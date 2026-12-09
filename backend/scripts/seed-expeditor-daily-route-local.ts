/**
 * Lokal dastavchik (ekspeditor) kunlik marshrut / xarita testi.
 *
 *   npm run seed:expeditor-daily-route --prefix backend
 *
 * Muhit:
 *   SEED_TENANT_SLUG=aksit
 *   SEED_EXPEDITOR_LOGIN=4445   (bo‘sh = eng ko‘p ochiq zakazli faol ekspeditor)
 *   SEED_PASSWORD=Parol123!
 *
 * Nima qiladi:
 *   - mijozlarga GPS (Qo‘qon atrofi)
 *   - jamoa qatoriga expeditor_user_id
 *   - shipped/new → picking + bugungi status_log (mobil «routes» filtri)
 *   - parol, app_access, to‘liq expeditor mobile_config
 */
import bcrypt from "bcryptjs";
import { Prisma, PrismaClient } from "@prisma/client";
import path from "path";
import { config } from "dotenv";
import { ensureMobileRolePermissions } from "../src/modules/mobile/mobile-role-permissions";

config({ path: path.join(__dirname, "..", ".env") });

const prisma = new PrismaClient();

/** Qo‘qon markazi atrofida test nuqtalari (haqiqiy mijoz nomlari saqlanadi). */
const QOQON = { lat: 40.5283, lon: 70.9425 };

function offsetCoord(i: number): { lat: number; lon: number } {
  const ring = Math.floor(i / 4);
  const corner = i % 4;
  const step = 0.004 + ring * 0.002;
  const dLat = corner === 0 || corner === 3 ? step : -step;
  const dLon = corner === 0 || corner === 1 ? step : -step;
  return {
    lat: Number((QOQON.lat + dLat).toFixed(8)),
    lon: Number((QOQON.lon + dLon).toFixed(8))
  };
}

function fullExpeditorMobileConfig() {
  return {
    schema_version: 1,
    gps: {
      tracking_enabled: true,
      tracking_interval_sec: 60,
      always_on: false
    },
    route: { daily_visit_limit: 80, readd_cooldown_days: 0 },
    misc: { visit_start_end_enabled: true },
    sync: { allowed_window_from: "05:00", allowed_window_to: "23:59" },
    orders: {
      allow_return_from_shelf: true,
      allow_partial_return_edit: true,
      allow_reload_from_vehicle: true,
      return_reason_required: false
    },
    expeditor: {
      accept_payment_for_order: true,
      accept_payment_on_delivery: true,
      accept_payment_from_debtors: true,
      delivery_payment_method_strict: false,
      fingerprint_required_for_shipment_confirm: false,
      photo_required_for_shipment_confirm: false,
      require_photo_report_before_visit: false
    }
  };
}

async function pickExpeditor(tenantId: number, loginHint: string | undefined) {
  if (loginHint) {
    const byLogin = await prisma.user.findFirst({
      where: { tenant_id: tenantId, login: loginHint, role: "expeditor" }
    });
    if (!byLogin) throw new Error(`Expeditor login topilmadi: ${loginHint}`);
    return byLogin;
  }

  const rows = await prisma.$queryRaw<
    Array<{ id: number; login: string; name: string; open_cnt: number }>
  >(Prisma.sql`
    SELECT u.id, u.login, u.name,
      (
        SELECT COUNT(*)::int FROM orders o
        WHERE o.expeditor_user_id = u.id
          AND o.status IN ('shipped', 'new', 'picking', 'delivering', 'confirmed')
      ) AS open_cnt
    FROM users u
    WHERE u.tenant_id = ${tenantId}
      AND u.role = 'expeditor'
      AND u.is_active = true
    ORDER BY open_cnt DESC, u.id ASC
    LIMIT 1
  `);
  if (!rows[0]) throw new Error("Faol ekspeditor yo‘q");
  const u = await prisma.user.findUniqueOrThrow({ where: { id: rows[0].id } });
  return u;
}

async function main() {
  const slug = (process.env.SEED_TENANT_SLUG || "aksit").trim();
  const loginHint = (process.env.SEED_EXPEDITOR_LOGIN || "").trim() || undefined;
  const password = (process.env.SEED_PASSWORD || "Parol123!").trim();
  if (password.length < 6) throw new Error("SEED_PASSWORD kamida 6 belgi");

  const tenant = await prisma.tenant.findUnique({ where: { slug } });
  if (!tenant) throw new Error(`Tenant topilmadi: ${slug}`);

  const exp = await pickExpeditor(tenant.id, loginHint);
  console.log(`[seed] expeditor id=${exp.id} login=${exp.login} name=${exp.name}`);

  await ensureMobileRolePermissions(tenant.id);

  const password_hash = await bcrypt.hash(password, 10);
  const prevEnt =
    exp.agent_entitlements && typeof exp.agent_entitlements === "object" && !Array.isArray(exp.agent_entitlements)
      ? (exp.agent_entitlements as Record<string, unknown>)
      : {};

  await prisma.user.update({
    where: { id: exp.id },
    data: {
      password_hash,
      is_active: true,
      app_access: true,
      can_authorize: true,
      dismissed_at: null,
      failed_login_count: 0,
      locked_until: null,
      agent_entitlements: {
        ...prevEnt,
        mobile_config: fullExpeditorMobileConfig()
      } as Prisma.InputJsonValue
    }
  });

  let orders = await prisma.order.findMany({
    where: {
      tenant_id: tenant.id,
      expeditor_user_id: exp.id,
      order_type: "order",
      status: { in: ["shipped", "new", "picking", "delivering", "confirmed"] }
    },
    select: { id: true, client_id: true, status: true, number: true },
    orderBy: { id: "asc" },
    take: 12
  });

  if (orders.length === 0) {
    throw new Error(
      `Ekspeditor ${exp.login} da ochiq zakaz yo‘q. SEED_EXPEDITOR_LOGIN=4445 (Otajonov) ni sinab ko‘ring.`
    );
  }

  const clientIds = [...new Set(orders.map((o) => o.client_id))];
  let idx = 0;
  for (const clientId of clientIds) {
    const { lat, lon } = offsetCoord(idx++);
    await prisma.client.update({
      where: { id: clientId },
      data: {
        is_active: true,
        latitude: new Prisma.Decimal(lat.toFixed(8)),
        longitude: new Prisma.Decimal(lon.toFixed(8))
      }
    });
    await prisma.clientAgentAssignment.updateMany({
      where: { tenant_id: tenant.id, client_id: clientId },
      data: { expeditor_user_id: exp.id }
    });
  }

  const now = new Date();
  for (const o of orders) {
    if (o.status === "picking" || o.status === "delivering") {
      const todayLog = await prisma.orderStatusLog.findFirst({
        where: {
          order_id: o.id,
          to_status: { in: ["picking", "delivering"] },
          created_at: {
            gte: new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0)
          }
        }
      });
      if (todayLog) continue;
    }

    const from = o.status;
    await prisma.order.update({
      where: { id: o.id },
      data: { status: "picking" }
    });
    await prisma.orderStatusLog.create({
      data: {
        order_id: o.id,
        from_status: from,
        to_status: "picking",
        user_id: exp.id,
        created_at: now
      }
    });
  }

  const ok = await bcrypt.compare(password, password_hash);
  console.log(`[seed] OK clients=${clientIds.length} orders=${orders.length} password_verify=${ok ? "OK" : "FAIL"}`);
  console.log(`[seed] Login: slug=${slug} login=${exp.login} (parol SEED_PASSWORD / default)`);
  console.log(`[seed] Mobil: marshrut / yetkazishlar → xarita (GPS nuqtalar Qo‘qon atrofida)`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
