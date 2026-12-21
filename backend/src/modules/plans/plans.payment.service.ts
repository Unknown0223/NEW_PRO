import { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import { withTransaction } from "../../lib/db-context";
import { tenantMonthRangeUtc } from "../../lib/workday-calendar";
import { loadTenantTimezone } from "../tenant-settings/tenant-timezone";
import { loadMonthPaymentFacts, loadMonthPaymentPlans } from "../payroll/payroll-payment";
import { paymentPct } from "../payroll/payroll-payment.pure";
import type { PaymentPlanQuery, SavePaymentPlansBody } from "./plans.payment.schema";

export type PaymentPlanRow = {
  user_id: number;
  name: string;
  code: string | null;
  branch: string | null;
  supervisor_id: number | null;
  supervisor_name: string | null;
  is_active: boolean;
  plan: number;
  fact: number;
  pct: number;
  comment: string | null;
};

/** Oy bo'yicha agentlar: oplata rejasi, fakt (tasdiqlangan to'lovlar) va bajarilish %. */
export async function getPaymentPlans(tenantId: number, q: PaymentPlanQuery) {
  const tz = await loadTenantTimezone(tenantId);
  const range = tenantMonthRangeUtc(q.year, q.month, tz);
  const saved = await prisma.agentPaymentPlan.findMany({
    where: { tenant_id: tenantId, year: q.year, month: q.month },
    select: { user_id: true, comment: true }
  });
  const allFacts = await loadMonthPaymentFacts(tenantId, range, null);
  const savedIds = [...new Set([...saved.map((s) => s.user_id), ...allFacts.keys()])];
  const agents = await prisma.user.findMany({
    where: {
      tenant_id: tenantId,
      role: "agent",
      OR: [{ is_active: true }, { id: { in: savedIds } }]
    },
    select: {
      id: true,
      name: true,
      code: true,
      branch: true,
      is_active: true,
      supervisor_user_id: true
    },
    orderBy: [{ branch: "asc" }, { name: "asc" }]
  });
  const supIds = [
    ...new Set(agents.map((a) => a.supervisor_user_id).filter((x): x is number => x != null))
  ];
  const [sups, plans] = await Promise.all([
    supIds.length
      ? prisma.user.findMany({
          where: { tenant_id: tenantId, id: { in: supIds } },
          select: { id: true, name: true }
        })
      : Promise.resolve([] as Array<{ id: number; name: string }>),
    loadMonthPaymentPlans(
      tenantId,
      q.year,
      q.month,
      agents.map((a) => a.id)
    )
  ]);
  const supName = new Map(sups.map((s) => [s.id, s.name]));
  const comments = new Map(saved.map((s) => [s.user_id, s.comment]));
  const rows: PaymentPlanRow[] = agents.map((a) => {
    const plan = plans.get(a.id) ?? 0;
    const fact = allFacts.get(a.id) ?? 0;
    return {
      user_id: a.id,
      name: a.name,
      code: a.code,
      branch: a.branch,
      supervisor_id: a.supervisor_user_id,
      supervisor_name:
        a.supervisor_user_id != null ? (supName.get(a.supervisor_user_id) ?? null) : null,
      is_active: a.is_active,
      plan,
      fact,
      pct: paymentPct(fact, plan),
      comment: comments.get(a.id) ?? null
    };
  });
  const planSum = rows.reduce((s, r) => s + r.plan, 0);
  const factSum = rows.reduce((s, r) => s + r.fact, 0);
  return {
    month: q.month,
    year: q.year,
    rows,
    totals: {
      plan: planSum,
      fact: Math.round(factSum * 100) / 100,
      pct: paymentPct(factSum, planSum),
      without_plan: rows.filter((r) => r.is_active && r.plan <= 0).length
    }
  };
}

/** Reja summalarini saqlash: 0 — qator o'chiriladi. Faqat shu tenant agentlari. */
export async function savePaymentPlans(
  tenantId: number,
  body: SavePaymentPlansBody,
  actorId: number | null
) {
  const ids = [...new Set(body.rows.map((r) => r.user_id))];
  const agents = await prisma.user.findMany({
    where: { tenant_id: tenantId, id: { in: ids }, role: "agent" },
    select: { id: true }
  });
  const allowed = new Set(agents.map((a) => a.id));
  const bad = ids.filter((id) => !allowed.has(id));
  if (bad.length) throw new Error("BAD_USER");

  let saved = 0;
  let removed = 0;
  await withTransaction(async (tx) => {
    for (const r of body.rows) {
      const key = {
        tenant_id_user_id_year_month: {
          tenant_id: tenantId,
          user_id: r.user_id,
          year: body.year,
          month: body.month
        }
      };
      if (r.amount <= 0 && !r.comment) {
        const del = await tx.agentPaymentPlan.deleteMany({
          where: { tenant_id: tenantId, user_id: r.user_id, year: body.year, month: body.month }
        });
        removed += del.count;
        continue;
      }
      const amount = new Prisma.Decimal(r.amount.toFixed(2));
      await tx.agentPaymentPlan.upsert({
        where: key,
        create: {
          tenant_id: tenantId,
          user_id: r.user_id,
          year: body.year,
          month: body.month,
          amount,
          comment: r.comment ?? null,
          updated_by: actorId
        },
        update: {
          amount,
          ...(r.comment !== undefined ? { comment: r.comment } : {}),
          updated_by: actorId
        }
      });
      saved += 1;
    }
  });
  return { saved, removed };
}
