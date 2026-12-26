import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import { logger } from "../../config/logger";
import { withTransaction } from "../../lib/db-context";
import { tenantMonthRangeUtc } from "../../lib/workday-calendar";
import { computePayroll, type CalcLine, type CalcResult, type KeptLine } from "./payroll.calc.pure";
import {
  loadPayrollCalcContext,
  loadPayrollUser,
  resolveUserFormulas,
  resolveUserScheme,
  type PayrollCalcContext
} from "./payroll.calc-context";
import { dropUnconfiguredDrafts, usersWithPaySetup } from "./payroll.calc-gate";
import { enabledCached, prevYm } from "./payroll.dirty";
import { loadPayrollInputs, type AttendancePrep, type LoadedPayrollInputs, type PayrollUserSnapshot } from "./payroll.inputs";
import { payrollRoleForSalaryMonth } from "../staff-transfer/staff-transfer-payroll.role";
import { leftoverPayrollSegments, scaleKpiByShare } from "../staff-transfer/staff-transfer-payroll.pure";
import { payrollRecordUnique } from "./payroll-record-key";
import { stableInputsJson } from "./payroll.formula-vars";
import type { PayrollMonthBundle } from "./payroll.month-shared";
import { notifyPermissionHolders } from "./payroll.notify";
import { clearDirty, handleFrozen, isMonthFrozen } from "./payroll.recalc-frozen";
export type RecalcOpts = {
  trigger: string;
  force?: boolean;
  ctx?: PayrollCalcContext;
  /** Oy bo'yicha bir marta yuklangan ma'lumot. Berilsa har xodimga qayta so'rov ketmaydi. */
  shared?: PayrollMonthBundle & { attendance: AttendancePrep };
  segment?: number;
  roleOverride?: string;
  dayShare?: number;
  factsOnThisSegment?: boolean;
};
export type RecalcOutcome = {
  status: "skipped" | "unchanged" | "updated" | "frozen" | "error";
  record_id?: number;
  error?: string;
  correction?: { year: number; month: number; amount: number };
};

const ym = (y: number, m: number) => `${y}-${String(m).padStart(2, "0")}`;
const dec = (v: unknown) => Number(v ?? 0);

function mapToObj(m: Map<number, unknown> | null | undefined): Record<string, unknown> | null {
  return m ? Object.fromEntries([...m.entries()].map(([k, v]) => [String(k), v])) : null;
}

function buildSnapshot(loaded: LoadedPayrollInputs, res: CalcResult, trigger: string) {
  const i = loaded.inputs;
  return {
    trigger,
    base: { ...loaded.base, item_parts: mapToObj(loaded.base.item_parts) },
    attendance: loaded.attendance,
    kpi: {
      fact_total: i.fact_total,
      fact_by_group: mapToObj(i.fact_by_group),
      plan_total: i.plan_total,
      plan_by_group: mapToObj(i.plan_by_group),
      returned_sum: i.returned_sum,
      team_total: i.team_total,
      team_plan_total: i.team_plan_total ?? null,
      team_plan_by_group: mapToObj(i.team_plan_by_group),
      expeditor: i.expeditor
    },
    plan_meta: loaded.plan_meta,
    fact_meta: loaded.fact_meta,
    formula_values: res.formula_values,
    base_explain: res.base_explain,
    warnings: [...res.warnings, ...loaded.plan_meta.warnings],
    salary_paid: res.salary_paid
  };
}

async function writeLines(tx: Prisma.TransactionClient, recordId: number, lines: CalcLine[]) {
  const keep = lines.map((l) => `${l.item_id}|${l.corr_key}`);
  const existing = await tx.payrollRecordLine.findMany({ where: { record_id: recordId }, select: { id: true, item_id: true, corr_key: true } });
  const drop = existing.filter((e) => !keep.includes(`${e.item_id}|${e.corr_key}`)).map((e) => e.id);
  if (drop.length) await tx.payrollRecordLine.deleteMany({ where: { id: { in: drop } } });
  for (const l of lines) {
    const data = {
      amount: l.amount,
      source: l.source,
      formula_snapshot: l.formula_snapshot,
      is_manual_override: l.is_manual_override,
      correction_for_year: l.correction_for_year,
      correction_for_month: l.correction_for_month,
      note: l.note,
      explain: l.explain ? (l.explain as Prisma.InputJsonValue) : Prisma.DbNull
    };
    await tx.payrollRecordLine.upsert({
      where: { record_id_item_id_corr_key: { record_id: recordId, item_id: l.item_id, corr_key: l.corr_key } },
      create: { record_id: recordId, item_id: l.item_id, corr_key: l.corr_key, ...data },
      update: data
    });
  }
}

async function sumSalaryPaid(tenantId: number, userId: number, year: number, month: number): Promise<number> {
  const agg = await prisma.payrollPayout.aggregate({
    where: { tenant_id: tenantId, user_id: userId, year, month, kind: "salary", status: "paid" },
    _sum: { amount_uzs: true }
  });
  return dec(agg._sum.amount_uzs);
}

async function carryFromPrev(tenantId: number, userId: number, year: number, month: number): Promise<number> {
  const p = prevYm({ year, month });
  const prev = await prisma.payrollRecord.findMany({
    where: { tenant_id: tenantId, user_id: userId, year: p.year, month: p.month },
    select: { balance: true }
  });
  const b = prev.reduce((s, r) => s + dec(r.balance), 0);
  return b < 0 ? Math.round(-b * 100) / 100 : 0;
}

/** Bitta xodim-oy qayta hisobi (avtonom). Muzlatilgan oy farqi keyingi ochiq oyga tuzatish bo'ladi. */
export async function recalcPayrollRecord(
  tenantId: number,
  userId: number,
  year: number,
  month: number,
  opts: RecalcOpts
): Promise<RecalcOutcome> {
  const startedAt = new Date();
  if (!(await enabledCached(tenantId))) return { status: "skipped" };
  if (opts.segment == null) {
    const { payrollMonthSegments } = await import("../staff-transfer/staff-transfer-payroll.pure");
    const hist = await prisma.staffRoleHistory.findMany({
      where: { tenant_id: tenantId, user_id: userId },
      select: { from_role: true, to_role: true, effective_date: true },
      take: 50
    });
    const loadedForSeg = opts.shared?.users.get(userId) ?? (await loadPayrollUser(tenantId, userId));
    const segs = payrollMonthSegments(loadedForSeg?.role ?? "", hist, year, month);
    if (segs.length > 1) {
      let last: RecalcOutcome = { status: "skipped" };
      const days = segs[0]!.to_day + (segs[1]!.to_day - segs[1]!.from_day + 1);
      for (const s of segs) {
        const span = s.to_day - s.from_day + 1;
        last = await recalcPayrollRecord(tenantId, userId, year, month, {
          ...opts,
          segment: s.segment,
          roleOverride: s.role,
          dayShare: span / days
        });
      }
      return last;
    }
    const leftover = leftoverPayrollSegments(segs.map((s) => s.segment));
    if (leftover.length > 0) {
      await prisma.payrollRecord.deleteMany({
        where: { tenant_id: tenantId, user_id: userId, year, month, segment: { in: leftover }, status: "draft" }
      });
    }
  }
  const segment = opts.segment ?? 0;
  const record = await prisma.payrollRecord.findUnique({
    where: payrollRecordUnique(tenantId, userId, year, month, segment),
    include: { lines: true }
  });
  const loadedUser = opts.shared?.users.get(userId) ?? (await loadPayrollUser(tenantId, userId));
  const salaryRole = opts.roleOverride
    ?? (loadedUser ? await payrollRoleForSalaryMonth(tenantId, loadedUser.id, loadedUser.role, year, month) : null);
  const user =
    loadedUser && salaryRole && salaryRole !== loadedUser.role ? { ...loadedUser, role: salaryRole } : loadedUser;
  if (!user || user.role === "admin") {
    if (record) await clearDirty(record.id, startedAt);
    return { status: "skipped", record_id: record?.id };
  }
  const ctx = opts.ctx ?? (await loadPayrollCalcContext(tenantId));
  const range = tenantMonthRangeUtc(year, month, ctx.env.timeZone);
  const placeholder = record != null && !record.calculated_at && record.status === "draft" && record.lines.length === 0;
  const dropPlaceholder = async (): Promise<RecalcOutcome> => {
    if (placeholder) await prisma.payrollRecord.deleteMany({ where: { id: record!.id, calculated_at: null, status: "draft" } });
    return { status: "skipped" };
  };
  if (!record || placeholder) {
    if (user.hired_at && user.hired_at >= range.to) return dropPlaceholder();
    if (user.dismissed_at && user.dismissed_at < range.from) return dropPlaceholder();
  }
  if (!opts.shared) {
    const keep = await usersWithPaySetup(tenantId, year, month, [userId]);
    if (!keep.has(userId)) {
      if (record?.status === "draft") await dropUnconfiguredDrafts(tenantId, year, month, [userId]);
      else if (record) await clearDirty(record.id, startedAt);
      return { status: "skipped", record_id: record?.id };
    }
  }

  try {
    const shared = opts.shared;
    const loaded = await loadPayrollInputs(tenantId, user, year, month, ctx.env, ctx.productGroups, shared);
    if (opts.dayShare != null && opts.dayShare < 1) {
      loaded.inputs.plan_days = Math.round(loaded.inputs.plan_days * opts.dayShare * 100) / 100;
      loaded.inputs.worked_days = Math.round(loaded.inputs.worked_days * opts.dayShare * 100) / 100;
      loaded.base.base_full = Math.round(loaded.base.base_full * opts.dayShare * 100) / 100;
      loaded.inputs.fact_total = scaleKpiByShare(loaded.inputs.fact_total, opts.dayShare);
      for (const [gid, fact] of loaded.inputs.fact_by_group) {
        loaded.inputs.fact_by_group.set(gid, scaleKpiByShare(fact, opts.dayShare));
      }
    }
    const schemeHit = await resolveUserScheme(ctx, user, year, month, shared ? (shared.overrides.get(userId) ?? []) : undefined);
    const { salaryFormula, formulas } = schemeHit
      ? { salaryFormula: null, formulas: [] }
      : await resolveUserFormulas(ctx, user, year, month, shared ? (shared.assignments.get(userId) ?? []) : undefined);
    const carry =
      segment === 0 ? (shared ? (shared.carry.get(userId) ?? 0) : await carryFromPrev(tenantId, userId, year, month)) : 0;
    const salaryPaid =
      segment === 0 ? (shared ? (shared.salaryPaid.get(userId) ?? 0) : await sumSalaryPaid(tenantId, userId, year, month)) : 0;
    const kept: KeptLine[] = (record?.lines ?? [])
      .filter((l) => l.source === "manual" || l.is_manual_override || l.corr_key !== "")
      .map((l) => ({
        item_id: l.item_id,
        amount: dec(l.amount),
        source: l.source,
        corr_key: l.corr_key,
        is_manual_override: l.is_manual_override,
        correction_for_year: l.correction_for_year,
        correction_for_month: l.correction_for_month,
        note: l.note
      }));
    const res = computePayroll({
      inputs: loaded.inputs,
      items: ctx.items,
      salaryFormula,
      formulas,
      kept,
      systemIds: ctx.systemIds,
      carryAmount: carry,
      salaryPaid,
      scheme: schemeHit?.scheme ?? null
    });
    if (schemeHit?.errors.length) res.errors.unshift(...schemeHit.errors);
    const schemeKey = schemeHit
      ? { id: schemeHit.scheme.scheme_id, rules: schemeHit.scheme.rules, attrs: schemeHit.scheme.attrs, ov: [...schemeHit.scheme.overrides] }
      : null;
    const hash = createHash("sha256")
      .update(stableInputsJson(loaded.inputs))
      .update(
        JSON.stringify({ salaryFormula, formulas, kept, carry, salaryPaid, cur: loaded.base.currency, items: [...ctx.items.values()], schemeKey })
      )
      .digest("hex");

    const fact = loaded.inputs.fact_total;
    const hasWork = loaded.inputs.plan_days > 0 || loaded.inputs.worked_days > 0 || fact.cost !== 0 || fact.count !== 0 || fact.order_count !== 0;
    if ((!record || placeholder) && !hasWork && loaded.base.base_full === 0 && res.lines.length === 0 && res.paid_total === 0 && carry === 0) {
      return dropPlaceholder();
    }
    const frozen = record != null && (record.status === "confirmed" || (opts.shared ? opts.shared.monthFrozen : await isMonthFrozen(tenantId, year, month)));
    if (record && record.inputs_hash === hash && !opts.force && !record.calc_error) {
      await clearDirty(record.id, startedAt);
      return { status: "unchanged", record_id: record.id };
    }
    if (frozen && record) {
      return await handleFrozen(tenantId, user, year, month, record, res, hash, startedAt, opts, ctx);
    }

    const snapshot = buildSnapshot(loaded, res, opts.trigger);
    const slotIds = [...new Set([...loaded.fact_meta.slot_ids, ...(loaded.plan_meta.slots as Array<{ slot_id: number }>).map((s) => s.slot_id)])];
    const data = {
      currency: loaded.base.currency,
      base_salary: res.base_salary,
      plan_days: loaded.inputs.plan_days,
      worked_days: loaded.inputs.worked_days,
      allowances_total: res.allowances_total,
      deductions_total: res.deductions_total,
      advances_total: res.advances_total,
      gross: res.gross,
      paid_total: res.paid_total,
      balance: res.balance,
      role: user.role,
      position: user.position,
      branch: user.branch,
      trade_direction_id: user.trade_direction_id,
      slot_ids: slotIds,
      employment_from: user.hired_at,
      employment_to: user.dismissed_at,
      calc_snapshot: snapshot as unknown as Prisma.InputJsonValue,
      scheme_id: schemeHit?.scheme.scheme_id ?? null,
      inputs_hash: hash,
      calculated_at: new Date(),
      calc_error: res.errors.length ? res.errors.join("; ").slice(0, 1000) : null
    };
    const saved = await withTransaction(async (tx) => {
      const rec = await tx.payrollRecord.upsert({
        where: payrollRecordUnique(tenantId, userId, year, month, segment),
        create: { tenant_id: tenantId, user_id: userId, year, month, segment, ...data },
        update: data
      });
      await writeLines(tx, rec.id, res.lines);
      return rec;
    });
    await clearDirty(saved.id, startedAt);
    if (res.errors.length && !record?.calc_error) {
      notifyPermissionHolders(tenantId, ["staff.zarplaty.update"], {
        title: "Ошибка формулы в зарплате",
        body: `${ym(year, month)}: ${res.errors[0]}`,
        href: `/users/salary?month=${ym(year, month)}&user=${userId}`
      });
    }
    return { status: "updated", record_id: saved.id };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    logger.warn({ err: e, tenantId, userId, year, month }, "payroll recalc failed");
    if (record) {
      await prisma.payrollRecord.update({ where: { id: record.id }, data: { calc_error: msg.slice(0, 1000) } });
    }
    return { status: "error", record_id: record?.id, error: msg };
  }
}

