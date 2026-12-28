import { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import { logger } from "../../config/logger";
import { withTransaction } from "../../lib/db-context";
import type { CalcResult } from "./payroll.calc.pure";
import type { PayrollCalcContext } from "./payroll.calc-context";
import { nextYm } from "./payroll.dirty";
import type { PayrollUserSnapshot } from "./payroll.inputs";
import { payrollRecordUnique } from "./payroll-record-key";
import { notifyPermissionHolders } from "./payroll.notify";
import type { RecalcOpts, RecalcOutcome } from "./payroll.recalc";

const ym = (y: number, m: number) => `${y}-${String(m).padStart(2, "0")}`;
const dec = (v: unknown) => Number(v ?? 0);

export async function clearDirty(recordId: number, startedAt: Date) {
  await prisma.$executeRaw(Prisma.sql`
    UPDATE payroll_records SET dirty_at = NULL, dirty_reasons = '[]'::jsonb
    WHERE id = ${recordId} AND (dirty_at IS NULL OR dirty_at <= ${startedAt})`);
}

export async function isMonthFrozen(tenantId: number, year: number, month: number): Promise<boolean> {
  const p = await prisma.payrollPeriod.findUnique({
    where: { tenant_id_year_month: { tenant_id: tenantId, year, month } },
    select: { status: true }
  });
  return p?.status === "closed";
}

type RecordWithLines = NonNullable<Awaited<ReturnType<typeof prisma.payrollRecord.findUnique>>> & {
  lines: Array<{ item_id: number; corr_key: string; amount: Prisma.Decimal }>;
};

export async function handleFrozen(
  tenantId: number,
  user: PayrollUserSnapshot,
  year: number,
  month: number,
  record: RecordWithLines,
  res: CalcResult,
  hash: string,
  startedAt: Date,
  opts: RecalcOpts,
  ctx: PayrollCalcContext
): Promise<RecalcOutcome> {
  const frozenGross = dec((record.frozen_snapshot as { gross?: number } | null)?.gross ?? record.gross);
  const paid = res.paid_total;
  const advLine = res.lines.find((l) => l.item_id === ctx.systemIds.advance);
  await withTransaction(async (tx) => {
    await tx.payrollRecord.update({
      where: { id: record.id },
      data: {
        advances_total: res.advances_total,
        paid_total: paid,
        balance: Math.round((frozenGross - paid) * 100) / 100,
        inputs_hash: hash,
        calc_snapshot: {
          ...(record.calc_snapshot as Record<string, unknown>),
          frozen_recheck: { at: new Date().toISOString(), live_gross: res.gross, trigger: opts.trigger }
        } as Prisma.InputJsonValue
      }
    });
    if (advLine) {
      await tx.payrollRecordLine.upsert({
        where: { record_id_item_id_corr_key: { record_id: record.id, item_id: advLine.item_id, corr_key: "" } },
        create: { record_id: record.id, item_id: advLine.item_id, corr_key: "", amount: advLine.amount, source: "advance" },
        update: { amount: advLine.amount }
      });
    } else {
      await tx.payrollRecordLine.deleteMany({ where: { record_id: record.id, item_id: ctx.systemIds.advance, corr_key: "" } });
    }
  });
  await clearDirty(record.id, startedAt);
  if (res.errors.length) {
    logger.warn({ tenantId, userId: user.id, year, month, errors: res.errors }, "payroll frozen recheck skipped correction");
    return { status: "frozen", record_id: record.id, error: res.errors.join("; ") };
  }

  const corrKey = ym(year, month);
  const delta = Math.round((res.gross - frozenGross) * 100) / 100;
  const existing = await prisma.payrollRecordLine.findMany({
    where: { corr_key: corrKey, item_id: ctx.systemIds.correction, record: { tenant_id: tenantId, user_id: user.id } },
    select: { id: true, amount: true, record: { select: { id: true, year: true, month: true, status: true } } }
  });
  let frozenSum = 0;
  for (const e of existing) {
    const f = e.record.status === "confirmed" || (await isMonthFrozen(tenantId, e.record.year, e.record.month));
    if (f) frozenSum += dec(e.amount);
  }
  const needed = Math.round((delta - frozenSum) * 100) / 100;

  let target = nextYm({ year, month });
  let targetRecord: { id: number; status: string } | null = null;
  for (let i = 0; i < 24; i++) {
    targetRecord = await prisma.payrollRecord.findUnique({
      where: payrollRecordUnique(tenantId, user.id, target.year, target.month),
      select: { id: true, status: true }
    });
    const closed = targetRecord?.status === "confirmed" || (await isMonthFrozen(tenantId, target.year, target.month));
    if (!closed) break;
    target = nextYm(target);
  }
  const openLine = existing.find((e) => e.record.year === target.year && e.record.month === target.month);
  if (Math.abs(needed) < 0.01 && !openLine) return { status: "frozen", record_id: record.id };

  const recId =
    targetRecord?.id ??
    (
      await prisma.payrollRecord.upsert({
        where: payrollRecordUnique(tenantId, user.id, target.year, target.month),
        create: { tenant_id: tenantId, user_id: user.id, year: target.year, month: target.month, role: user.role, branch: user.branch },
        update: {}
      })
    ).id;
  await prisma.payrollRecordLine.upsert({
    where: { record_id_item_id_corr_key: { record_id: recId, item_id: ctx.systemIds.correction, corr_key: corrKey } },
    create: {
      record_id: recId,
      item_id: ctx.systemIds.correction,
      corr_key: corrKey,
      amount: needed,
      source: "correction",
      correction_for_year: year,
      correction_for_month: month,
      note: `Корректировка за ${corrKey}`
    },
    update: { amount: needed }
  });
  if (!openLine && Math.abs(needed) >= 0.01) {
    notifyPermissionHolders(tenantId, ["staff.zarplaty.view"], {
      title: "Корректировка зарплаты",
      body: `Изменились данные закрытого месяца ${corrKey}: ${needed.toLocaleString("ru-RU")} → ${ym(target.year, target.month)}`,
      href: `/users/salary?month=${ym(target.year, target.month)}&user=${user.id}`
    });
  }
  const { recalcPayrollRecord } = await import("./payroll.recalc");
  await recalcPayrollRecord(tenantId, user.id, target.year, target.month, { trigger: "correction", force: true, ctx });
  return { status: "frozen", record_id: record.id, correction: { year: target.year, month: target.month, amount: needed } };
}
