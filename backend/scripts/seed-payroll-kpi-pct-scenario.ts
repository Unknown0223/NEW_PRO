/**
 * Aksit · 2026-10: FIX=1M, 3 KPI × shuffled 70/80/90%, savdo=plan×pct, tabel −0..10 kun.
 *
 *   npx tsx scripts/seed-payroll-kpi-pct-scenario.ts
 */
import "dotenv/config";
import { Prisma } from "@prisma/client";
import { prisma } from "../src/config/database";
import { listCalendarWorkingDays } from "../src/lib/workday-calendar";
import { parseWorkdaysState } from "../src/modules/tabel/workdays.service";
import { applyResPreset } from "../src/modules/payroll/payroll.preset.service";
import { assignResKpiGroups } from "../src/modules/payroll/payroll.preset.assign";
import { updatePayrollSettings } from "../src/modules/payroll/payroll.settings";
import { recalcPayrollMonth } from "../src/modules/payroll/payroll.recalc-month";
import { mergeItemAmounts } from "../src/modules/payroll/payroll.item-amounts.pure";
import {
  deficitFromSeed,
  factCost,
  shufflePercents,
  workedDays
} from "../src/modules/payroll/payroll-kpi-seed.pure";

const YEAR = 2026;
const MONTH = 10;
const SLUG = "aksit";
const FIX = 1_000_000;
const KPI_FUND = 500_000;
const PLAN_COST = 1_000_000;
const TAG = `SEED-KPI-PCT-${YEAR}-${String(MONTH).padStart(2, "0")}`;

function isRealAgentName(name: string | null | undefined): boolean {
  const n = (name ?? "").trim().toLowerCase();
  if (!n) return false;
  if (n.includes("vacant") || n.includes("vakant") || n.includes("вакант")) return false;
  if (n.startsWith("seed-kpi")) return false;
  return true;
}

async function main() {
  const tenant = await prisma.tenant.findUnique({ where: { slug: SLUG }, select: { id: true, settings: true } });
  if (!tenant) throw new Error(`Tenant ${SLUG} topilmadi`);
  const tenantId = tenant.id;
  const actor = await prisma.user.findFirst({
    where: { tenant_id: tenantId, is_active: true, role: { in: ["admin", "operator", "supervisor"] } },
    select: { id: true }
  });
  if (!actor) throw new Error("Admin/operator topilmadi");

  const warehouse = await prisma.warehouse.findFirst({ where: { tenant_id: tenantId, is_active: true }, select: { id: true } });
  const client = await prisma.client.findFirst({
    where: { tenant_id: tenantId, is_active: true, merged_into_client_id: null },
    select: { id: true }
  });
  if (!warehouse || !client) throw new Error("Ombor yoki klient yo‘q");

  // Faqat prod/real agentlar — soxta seed yaratilmaydi
  const agents = (
    await prisma.user.findMany({
      where: { tenant_id: tenantId, role: "agent", is_active: true },
      orderBy: { id: "asc" },
      select: { id: true, name: true, login: true }
    })
  ).filter((a) => isRealAgentName(a.name));
  if (!agents.length) throw new Error("Real agent topilmadi (VACANT/seed filtridan keyin bo‘sh)");
  console.error(`Real agents: ${agents.length}`);

  await updatePayrollSettings(tenantId, { enabled: true, parallel_run: true, salary_queue_enabled: true }, actor.id);
  await applyResPreset(tenantId, actor.id, { year: YEAR, month: MONTH });

  const td =
    (await prisma.tradeDirection.findFirst({ where: { tenant_id: tenantId, is_active: true } })) ??
    (await prisma.tradeDirection.create({
      data: { tenant_id: tenantId, name: `${TAG} Direction`, code: "SEEDKPI", sort_order: 0 }
    }));

  const groupSpecs = [
    { code: "SK1", name: `${TAG} KPI-1`, sort: 1 },
    { code: "SK2", name: `${TAG} KPI-2`, sort: 2 },
    { code: "SK3", name: `${TAG} KPI-3`, sort: 3 }
  ];
  const groups: Array<{ id: number; name: string }> = [];
  const products: number[] = [];
  for (const g of groupSpecs) {
    let row = await prisma.kpiGroup.findFirst({ where: { tenant_id: tenantId, code: g.code } });
    if (!row) {
      row = await prisma.kpiGroup.create({
        data: { tenant_id: tenantId, name: g.name, code: g.code, sort_order: g.sort, is_active: true }
      });
    } else {
      row = await prisma.kpiGroup.update({
        where: { id: row.id },
        data: { name: g.name, sort_order: g.sort, is_active: true }
      });
    }
    groups.push({ id: row.id, name: row.name });
    const sku = `${TAG}-P${g.sort}`;
    let product = await prisma.product.findFirst({ where: { tenant_id: tenantId, sku } });
    if (!product) {
      product = await prisma.product.create({
        data: {
          tenant_id: tenantId,
          name: `${TAG} Product ${g.sort}`,
          sku,
          is_active: true,
          unit: "dona"
        }
      });
    }
    products.push(product.id);
    await prisma.kpiGroupProduct.upsert({
      where: { kpi_group_id_product_id: { kpi_group_id: row.id, product_id: product.id } },
      create: { kpi_group_id: row.id, product_id: product.id },
      update: {}
    });
    await prisma.stock.upsert({
      where: {
        tenant_id_warehouse_id_product_id: {
          tenant_id: tenantId,
          warehouse_id: warehouse.id,
          product_id: product.id
        }
      },
      create: {
        tenant_id: tenantId,
        warehouse_id: warehouse.id,
        product_id: product.id,
        qty: new Prisma.Decimal(1_000_000),
        reserved_qty: new Prisma.Decimal(0)
      },
      update: { qty: new Prisma.Decimal(1_000_000) }
    });
    for (const a of agents) {
      await prisma.kpiGroupAgent.upsert({
        where: { kpi_group_id_user_id: { kpi_group_id: row.id, user_id: a.id } },
        create: { kpi_group_id: row.id, user_id: a.id },
        update: {}
      });
    }
  }

  const kpiItems = await prisma.payrollItem.findMany({
    where: { tenant_id: tenantId, name: { in: ["KPI 1", "KPI 2", "KPI 3"] } },
    select: { id: true, name: true }
  });
  const itemByName = Object.fromEntries(kpiItems.map((i) => [i.name, i.id]));
  for (const a of agents) {
    const patch: Record<string, number> = {};
    for (const name of ["KPI 1", "KPI 2", "KPI 3"]) {
      const id = itemByName[name];
      if (id) patch[String(id)] = KPI_FUND;
    }
    const prev = await prisma.payrollEmployeeConfig.findUnique({
      where: { tenant_id_user_id: { tenant_id: tenantId, user_id: a.id } }
    });
    await prisma.payrollEmployeeConfig.upsert({
      where: { tenant_id_user_id: { tenant_id: tenantId, user_id: a.id } },
      create: {
        tenant_id: tenantId,
        user_id: a.id,
        base_amount: new Prisma.Decimal(FIX),
        item_amounts: patch
      },
      update: {
        base_amount: new Prisma.Decimal(FIX),
        item_amounts: mergeItemAmounts(prev?.item_amounts, patch)
      }
    });
  }

  await prisma.payrollBonusAssignment.deleteMany({
    where: { tenant_id: tenantId, year: YEAR, month: MONTH, user_id: { in: agents.map((a) => a.id) } }
  });
  await assignResKpiGroups(tenantId, YEAR, MONTH, actor.id);

  for (let gi = 0; gi < groups.length; gi++) {
    const g = groups[gi]!;
    const plan = await prisma.salesKpiPlan.upsert({
      where: {
        tenant_id_month_year_trade_direction_id_kpi_group_id: {
          tenant_id: tenantId,
          month: MONTH,
          year: YEAR,
          trade_direction_id: td.id,
          kpi_group_id: g.id
        }
      },
      create: {
        tenant_id: tenantId,
        month: MONTH,
        year: YEAR,
        trade_direction_id: td.id,
        kpi_group_id: g.id,
        status: "approved",
        created_by: actor.id,
        approved_by: actor.id,
        approved_at: new Date()
      },
      update: { status: "approved", approved_by: actor.id, approved_at: new Date() }
    });
    for (const a of agents) {
      await prisma.salesKpiPlanTarget.upsert({
        where: { plan_id_user_id: { plan_id: plan.id, user_id: a.id } },
        create: {
          tenant_id: tenantId,
          plan_id: plan.id,
          user_id: a.id,
          cost: new Prisma.Decimal(PLAN_COST),
          status: "approved"
        },
        update: { cost: new Prisma.Decimal(PLAN_COST), status: "approved" }
      });
    }
  }

  // Eski seed buyurtmalar
  const old = await prisma.order.findMany({
    where: { tenant_id: tenantId, comment: { startsWith: TAG } },
    select: { id: true }
  });
  if (old.length) {
    const ids = old.map((o) => o.id);
    await prisma.orderStatusLog.deleteMany({ where: { order_id: { in: ids } } });
    await prisma.orderItem.deleteMany({ where: { order_id: { in: ids } } });
    await prisma.order.deleteMany({ where: { id: { in: ids } } });
  }

  const deliveredAt = new Date(Date.UTC(YEAR, MONTH - 1, 15, 10, 0, 0));
  const summary: Array<Record<string, unknown>> = [];

  for (const a of agents) {
    const pcts = shufflePercents(a.id * 97 + YEAR * 13 + MONTH);
    const wdState = parseWorkdaysState(tenant.settings ?? {});
    const planDays = listCalendarWorkingDays(wdState, "agent", a.id, YEAR, MONTH).length;
    const deficit = deficitFromSeed(a.id * 31 + MONTH);
    const worked = workedDays(planDays, deficit);

    for (let i = 0; i < 3; i++) {
      const pct = pcts[i]!;
      const amount = factCost(PLAN_COST, pct);
      const productId = products[i]!;
      const order = await prisma.order.create({
        data: {
          tenant_id: tenantId,
          number: `${TAG}-${a.id}-${i + 1}-${Date.now()}`,
          client_id: client.id,
          agent_id: a.id,
          warehouse_id: warehouse.id,
          status: "delivered",
          order_type: "order",
          comment: `${TAG} u${a.id} g${i + 1} p${pct}`,
          total_sum: new Prisma.Decimal(amount),
          created_at: deliveredAt,
          updated_at: deliveredAt
        }
      });
      await prisma.orderItem.create({
        data: {
          order_id: order.id,
          product_id: productId,
          qty: new Prisma.Decimal(1),
          price: new Prisma.Decimal(amount),
          total: new Prisma.Decimal(amount),
          is_bonus: false
        }
      });
      await prisma.orderStatusLog.create({
        data: {
          order_id: order.id,
          from_status: "new",
          to_status: "delivered",
          created_at: deliveredAt,
          user_id: actor.id
        }
      });
    }

    const mStart = new Date(Date.UTC(YEAR, MONTH - 1, 1));
    const mEnd = new Date(Date.UTC(YEAR, MONTH, 1));
    await prisma.attendanceDayRecord.deleteMany({
      where: { tenant_id: tenantId, user_id: a.id, work_date: { gte: mStart, lt: mEnd } }
    });
    const workYmds = listCalendarWorkingDays(wdState, "agent", a.id, YEAR, MONTH);
    for (let di = 0; di < workYmds.length; di++) {
      const ymd = workYmds[di]!;
      const status = di < worked ? "worked" : "absent";
      await prisma.attendanceDayRecord.create({
        data: {
          tenant_id: tenantId,
          user_id: a.id,
          work_date: new Date(`${ymd}T00:00:00.000Z`),
          status,
          source: "manual",
          worked_minutes: status === "worked" ? 480 : 0,
          override_by: actor.id,
          override_comment: TAG
        }
      });
    }

    summary.push({
      user_id: a.id,
      name: a.name,
      pcts,
      plan_days: planDays,
      worked,
      plans: PLAN_COST,
      facts: pcts.map((p) => factCost(PLAN_COST, p))
    });
  }

  const recalc = await recalcPayrollMonth(tenantId, YEAR, MONTH, {
    trigger: "seed-kpi-pct",
    force: true,
    userIds: agents.map((a) => a.id)
  });

  const records = await prisma.payrollRecord.findMany({
    where: { tenant_id: tenantId, year: YEAR, month: MONTH, user_id: { in: agents.map((a) => a.id) } },
    select: {
      user_id: true,
      base_salary: true,
      worked_days: true,
      plan_days: true,
      gross: true,
      status: true,
      calc_error: true,
      lines: { select: { item_id: true, amount: true, source: true } }
    }
  });
  const nameById = Object.fromEntries(agents.map((a) => [a.id, a.name]));
  const outRecords = records.map((r) => ({ ...r, name: nameById[r.user_id] ?? null }));

  console.log(JSON.stringify({ tag: TAG, tenantId, recalc, summary, records: outRecords }, null, 2));
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
