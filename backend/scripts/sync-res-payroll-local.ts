/**
 * Lokal aksit: RES formulalar + Excel mahsulot→KPI + setka + dekabr recalc.
 *
 *   npx tsx scripts/sync-res-payroll-local.ts
 */
import "dotenv/config";
import { prisma } from "../src/config/database";
import { listCalendarWorkingDays } from "../src/lib/workday-calendar";
import { applyResPreset } from "../src/modules/payroll/payroll.preset.service";
import { assignResKpiGroups } from "../src/modules/payroll/payroll.preset.assign";
import { updatePayrollSettings } from "../src/modules/payroll/payroll.settings";
import { recalcPayrollMonth } from "../src/modules/payroll/payroll.recalc-month";
import {
  RES_PRIMARY_KPI_GROUP_NAMES,
  resExcelProductBindings
} from "../src/modules/payroll/payroll.res-kpi-map.pure";
import { RES_AGENT_KPI } from "../src/modules/payroll/payroll.preset.pure";
import { parseWorkdaysState } from "../src/modules/tabel/workdays.service";

const SLUG = "aksit";
const YEAR = 2026;
const MONTH = 12;
const TAG = "SYNC-RES-LOCAL";

async function main() {
  const tenant = await prisma.tenant.findUnique({ where: { slug: SLUG }, select: { id: true } });
  if (!tenant) throw new Error(`Tenant ${SLUG} topilmadi`);
  const tenantId = tenant.id;
  const actor = await prisma.user.findFirst({
    where: { tenant_id: tenantId, is_active: true, role: { in: ["admin", "operator", "supervisor"] } },
    select: { id: true }
  });
  if (!actor) throw new Error("Actor topilmadi");

  console.log("1) payroll enable + RES preset…");
  await updatePayrollSettings(tenantId, { enabled: true, parallel_run: true, salary_queue_enabled: true }, actor.id);
  const preset = await applyResPreset(tenantId, actor.id, { year: YEAR, month: MONTH });
  console.log(preset);

  console.log("2) 4 asosiy KPI guruh sort_order + bonus_formula…");
  const groups = await prisma.kpiGroup.findMany({
    where: { tenant_id: tenantId, name: { in: [...RES_PRIMARY_KPI_GROUP_NAMES] } },
    select: { id: true, name: true }
  });
  const byName = new Map(groups.map((g) => [g.name, g.id]));
  for (const [i, name] of RES_PRIMARY_KPI_GROUP_NAMES.entries()) {
    const id = byName.get(name);
    if (!id) {
      console.warn("  missing group", name);
      continue;
    }
    await prisma.kpiGroup.update({
      where: { id },
      data: {
        is_active: true,
        sort_order: (i + 1) * 10,
        bonus_formula: RES_AGENT_KPI
      }
    });
  }
  // Boshqa guruhlarni orqaga
  await prisma.kpiGroup.updateMany({
    where: {
      tenant_id: tenantId,
      NOT: { name: { in: [...RES_PRIMARY_KPI_GROUP_NAMES] } }
    },
    data: { sort_order: 500 }
  });

  console.log("3) mahsulot → kpi_group_products…");
  const bindings = resExcelProductBindings();
  let linked = 0;
  let missingSku = 0;
  for (const [groupName, codes] of bindings) {
    const gid = byName.get(groupName);
    if (!gid) continue;
    const products = await prisma.product.findMany({
      where: { tenant_id: tenantId, sku: { in: codes } },
      select: { id: true, sku: true }
    });
    const found = new Set(products.map((p) => p.sku));
    for (const c of codes) if (!found.has(c)) missingSku++;
    for (const p of products) {
      // Barcha guruhlardan olib, faqat bitta asosiy KPI ga bog‘lash (multi-group FACT=0)
      await prisma.kpiGroupProduct.deleteMany({ where: { product_id: p.id } });
      await prisma.kpiGroupProduct.create({ data: { kpi_group_id: gid, product_id: p.id } });
      linked++;
    }
  }
  console.log({ linked, missingSku });

  console.log("4) agentlarni 4 guruhga bog‘lash…");
  const agents = await prisma.user.findMany({
    where: { tenant_id: tenantId, is_active: true, role: { in: ["agent", "supervisor"] } },
    select: { id: true, role: true }
  });
  const primaryIds = RES_PRIMARY_KPI_GROUP_NAMES.map((n) => byName.get(n)).filter((id): id is number => id != null);
  let agentLinks = 0;
  for (const u of agents) {
    for (const gid of primaryIds) {
      await prisma.kpiGroupAgent.upsert({
        where: { kpi_group_id_user_id: { kpi_group_id: gid, user_id: u.id } },
        create: { kpi_group_id: gid, user_id: u.id },
        update: {}
      });
      agentLinks++;
    }
  }
  console.log({ agents: agents.length, agentLinks });

  console.log("5) Noyabr PLAN → dekabr nusxa…");
  const novPlans = await prisma.salesKpiPlan.findMany({
    where: { tenant_id: tenantId, year: YEAR, month: MONTH - 1 },
    include: { targets: true }
  });
  let plansCopied = 0;
  for (const p of novPlans) {
    const created = await prisma.salesKpiPlan.upsert({
      where: {
        tenant_id_month_year_trade_direction_id_kpi_group_id: {
          tenant_id: tenantId,
          month: MONTH,
          year: YEAR,
          trade_direction_id: p.trade_direction_id,
          kpi_group_id: p.kpi_group_id
        }
      },
      create: {
        tenant_id: tenantId,
        month: MONTH,
        year: YEAR,
        trade_direction_id: p.trade_direction_id,
        kpi_group_id: p.kpi_group_id,
        status: "approved",
        created_by: actor.id,
        approved_by: actor.id,
        approved_at: new Date()
      },
      update: { status: "approved" }
    });
    for (const t of p.targets) {
      await prisma.salesKpiPlanTarget.upsert({
        where: { plan_id_user_id: { plan_id: created.id, user_id: t.user_id } },
        create: {
          tenant_id: tenantId,
          plan_id: created.id,
          user_id: t.user_id,
          work_slot_id: t.work_slot_id,
          cost: t.cost,
          count: t.count,
          volume: t.volume,
          acb: t.acb,
          order_count: t.order_count,
          status: "approved"
        },
        update: { cost: t.cost, status: "approved", work_slot_id: t.work_slot_id }
      });
    }
    plansCopied++;
  }
  console.log({ novPlans: novPlans.length, plansCopied });

  console.log("5b) Dekabr savdo fakti (plan×70%) — KPI formulasi uchun…");
  const warehouse = await prisma.warehouse.findFirst({
    where: { tenant_id: tenantId, is_active: true },
    select: { id: true }
  });
  const client = await prisma.client.findFirst({
    where: { tenant_id: tenantId, is_active: true, merged_into_client_id: null },
    select: { id: true }
  });
  const productByGroup = new Map<number, number>();
  for (const [name, codes] of bindings) {
    const gid = byName.get(name);
    if (!gid) continue;
    const p = await prisma.product.findFirst({
      where: { tenant_id: tenantId, sku: codes[0] },
      select: { id: true }
    });
    if (p) productByGroup.set(gid, p.id);
  }
  const oldSeed = await prisma.order.findMany({
    where: { tenant_id: tenantId, comment: { startsWith: TAG } },
    select: { id: true }
  });
  if (oldSeed.length) {
    const ids = oldSeed.map((o) => o.id);
    await prisma.orderStatusLog.deleteMany({ where: { order_id: { in: ids } } });
    await prisma.orderItem.deleteMany({ where: { order_id: { in: ids } } });
    await prisma.order.deleteMany({ where: { id: { in: ids } } });
  }
  let factOrders = 0;
  const DEFAULT_PLAN = 30_000_000;
  if (warehouse && client && primaryIds.length) {
    // Dup POMPI nomini o‘chirish
    const pomp = await prisma.kpiGroup.findMany({
      where: { tenant_id: tenantId, name: "POMPI LIPUCHKA" },
      orderBy: { id: "desc" }
    });
    for (const g of pomp.slice(1)) {
      await prisma.kpiGroup.update({
        where: { id: g.id },
        data: { is_active: false, name: `POMPI LIPUCHKA (dup ${g.id})` }
      });
    }
    await prisma.salesKpiPlanTarget.updateMany({
      where: { plan: { tenant_id: tenantId, year: YEAR, month: MONTH, kpi_group_id: { in: primaryIds } } },
      data: { cost: DEFAULT_PLAN, status: "approved" }
    });
    const decPlans = await prisma.salesKpiPlan.findMany({
      where: {
        tenant_id: tenantId,
        year: YEAR,
        month: MONTH,
        kpi_group_id: { in: primaryIds }
      },
      include: { targets: true }
    });
    const at = new Date(Date.UTC(YEAR, MONTH - 1, 8, 10, 0, 0));
    for (const plan of decPlans) {
      const productId = productByGroup.get(plan.kpi_group_id);
      if (!productId) continue;
      for (const t of plan.targets) {
        const cost = Number(t.cost) || DEFAULT_PLAN;
        if (!(cost > 0)) continue;
        const amount = Math.round(cost * 0.7);
        const order = await prisma.order.create({
          data: {
            tenant_id: tenantId,
            number: `${TAG}-${t.user_id}-${plan.kpi_group_id}-${factOrders}`,
            client_id: client.id,
            agent_id: t.user_id,
            warehouse_id: warehouse.id,
            status: "delivered",
            order_type: "order",
            comment: `${TAG} kpi${plan.kpi_group_id}`,
            total_sum: amount,
            created_at: at,
            updated_at: at
          }
        });
        await prisma.orderItem.create({
          data: {
            order_id: order.id,
            product_id: productId,
            qty: 1,
            price: amount,
            total: amount,
            is_bonus: false
          }
        });
        await prisma.orderStatusLog.create({
          data: {
            order_id: order.id,
            from_status: "new",
            to_status: "delivered",
            created_at: at,
            user_id: actor.id
          }
        });
        factOrders++;
      }
    }
  }
  console.log({ factOrders, hasWh: !!warehouse, hasClient: !!client });

  console.log("6) Tabel: ish kunlarini worked qilish (MTD)…");
  const tenantRow = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { settings: true } });
  const wdState = parseWorkdaysState(tenantRow?.settings ?? {});
  const today = new Date();
  const todayYmd = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  let attUpserts = 0;
  for (const u of agents) {
    const ymds = listCalendarWorkingDays(wdState, u.role, u.id, YEAR, MONTH);
    for (const ymd of ymds) {
      if (ymd > todayYmd) continue;
      const workDate = new Date(`${ymd}T00:00:00.000Z`);
      await prisma.attendanceDayRecord.deleteMany({
        where: { tenant_id: tenantId, user_id: u.id, work_date: workDate }
      });
      await prisma.attendanceDayRecord.create({
        data: {
          tenant_id: tenantId,
          user_id: u.id,
          work_date: workDate,
          status: "worked",
          source: "manual",
          worked_minutes: 480,
          override_by: actor.id,
          override_comment: TAG
        }
      });
      attUpserts++;
    }
  }
  console.log({ attUpserts });

  console.log("7) KPI bonus assign (eski biriktirishlarni tozalab)…");
  await prisma.payrollBonusAssignment.deleteMany({
    where: { tenant_id: tenantId, year: YEAR, month: MONTH }
  });
  const assign = await assignResKpiGroups(tenantId, YEAR, MONTH, actor.id);
  console.log(assign);

  console.log("8) recalc", YEAR, MONTH, "…");
  const recalc = await recalcPayrollMonth(tenantId, YEAR, MONTH, { trigger: "sync-res-local", force: true });
  console.log(recalc);

  const sample = await prisma.payrollRecord.findMany({
    where: { tenant_id: tenantId, year: YEAR, month: MONTH },
    take: 5,
    orderBy: { gross: "desc" },
    select: {
      user_id: true,
      gross: true,
      base_salary: true,
      lines: { select: { amount: true, item_id: true }, take: 8 }
    }
  });
  const uids = sample.map((r) => r.user_id);
  const users = await prisma.user.findMany({
    where: { id: { in: uids } },
    select: { id: true, name: true }
  });
  const nameBy = new Map(users.map((u) => [u.id, u.name]));
  const itemIds = [...new Set(sample.flatMap((r) => r.lines.map((l) => l.item_id)))];
  const items = await prisma.payrollItem.findMany({
    where: { id: { in: itemIds } },
    select: { id: true, name: true }
  });
  const itemBy = new Map(items.map((i) => [i.id, i.name]));
  console.log(
    "sample",
    sample.map((r) => ({
      name: nameBy.get(r.user_id),
      gross: Number(r.gross),
      base: Number(r.base_salary),
      lines: r.lines.map((l) => `${itemBy.get(l.item_id)}:${Number(l.amount)}`)
    }))
  );

  const total = await prisma.payrollRecord.count({ where: { tenant_id: tenantId, year: YEAR, month: MONTH } });
  const withGross = await prisma.payrollRecord.count({
    where: { tenant_id: tenantId, year: YEAR, month: MONTH, gross: { gt: 0 } }
  });
  console.log({ totalRecords: total, withGross });
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
