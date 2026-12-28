import { prisma } from "../../../config/database";
import { listMonthDays, ymdInTimeZone } from "../../../lib/workday-calendar";
import { applyLateAllowance, normalizeLatenessRules } from "../../tabel/tabel-engine.pure";
import { applyAgentNormForUser } from "../../timesheet/timesheet.agent-norm";
import type { NormDay } from "../../timesheet/timesheet.agent-norm.pure";
import { resolveAttendanceCell } from "../../timesheet/timesheet.day-ledger";
import { defaultTimesheetDay, employmentYmd } from "../../timesheet/timesheet.day-status";
import { statusWorkValue, type AttendanceSource, type AttendanceStatus } from "../../timesheet/timesheet.service";
import { prepareAttendance, type PayrollUserSnapshot, type TenantPayrollEnv } from "../payroll.inputs";

export type DailyAttendanceResult = {
  /** Indeks 0..30 = oyning 1..31-kuni (`null` = kelajak / ishga kirishdan oldin / dam olish). */
  daily: Array<number | null>;
  worked: number;
};

type DayRec = { status: AttendanceStatus; source: AttendanceSource; late_minutes: number };

const OFF_STATUSES = new Set<string>(["weekend", "holiday", "off", "day_off", "not_employed", "future"]);

/**
 * Barcha xodimlar (`agent`, `supervisor`, `expeditor`) uchun oyning 1..31-kunlari
 * bo'yicha tabel (`payroll.inputs.ts` bilan aynan bir xil qoida).
 */
export async function loadMonthlyDailyAttendance(
  tenantId: number,
  users: PayrollUserSnapshot[],
  year: number,
  month: number,
  env: TenantPayrollEnv,
  asOfYmd?: string
): Promise<Map<number, DailyAttendanceResult>> {
  const out = new Map<number, DailyAttendanceResult>();
  if (users.length === 0) return out;

  const userIds = users.map((u) => u.id);
  const monthDays = listMonthDays(year, month);
  const cutoffYmd = asOfYmd && asOfYmd <= ymdInTimeZone(new Date(), env.timeZone)
    ? asOfYmd
    : ymdInTimeZone(new Date(), env.timeZone);
  const mStart = new Date(Date.UTC(year, month - 1, 1));
  const mEnd = new Date(Date.UTC(year, month, 1));

  const [prep, dayRecs, absenceReqs] = await Promise.all([
    prepareAttendance(tenantId, users, year, month, env),
    prisma.attendanceDayRecord
      .findMany({
        where: { tenant_id: tenantId, user_id: { in: userIds }, work_date: { gte: mStart, lt: mEnd } },
        select: { user_id: true, work_date: true, status: true, source: true, late_minutes: true }
      })
      .catch(() => [] as Array<{ user_id: number; work_date: Date; status: string; source: string; late_minutes: number }>),
    prisma.staffAbsenceRequest
      .findMany({
        where: {
          tenant_id: tenantId,
          user_id: { in: userIds },
          status: "approved",
          from_date: { lt: mEnd },
          to_date: { gte: mStart }
        },
        select: { user_id: true, type: true, from_date: true, to_date: true }
      })
      .catch(() => [] as Array<{ user_id: number; type: string; from_date: Date; to_date: Date }>)
  ]);

  const recsByUser = new Map<number, Map<string, DayRec>>();
  const ensureMap = (uid: number) => {
    let m = recsByUser.get(uid);
    if (!m) {
      m = new Map();
      recsByUser.set(uid, m);
    }
    return m;
  };
  for (const req of absenceReqs) {
    const fStr = req.from_date.toISOString().slice(0, 10);
    const tStr = req.to_date.toISOString().slice(0, 10);
    const m = ensureMap(req.user_id);
    for (const ymd of monthDays) {
      if (ymd >= fStr && ymd <= tStr) {
        m.set(ymd, { status: req.type as AttendanceStatus, source: "request", late_minutes: 0 });
      }
    }
  }
  for (const r of dayRecs) {
    ensureMap(r.user_id).set(r.work_date.toISOString().slice(0, 10), {
      status: r.status as AttendanceStatus,
      source: r.source as AttendanceSource,
      late_minutes: r.late_minutes
    });
  }

  const rootObj =
    env.settings && typeof env.settings === "object" && !Array.isArray(env.settings)
      ? (env.settings as Record<string, unknown>)
      : {};
  const tabelCfg =
    rootObj.tabel_settings && typeof rootObj.tabel_settings === "object" && !Array.isArray(rootObj.tabel_settings)
      ? (rootObj.tabel_settings as Record<string, unknown>)
      : {};
  const latenessRules = normalizeLatenessRules(tabelCfg.lateness);

  for (const user of users) {
    const recMap = recsByUser.get(user.id) ?? new Map<string, DayRec>();
    const hiredYmd = employmentYmd(user.hired_at, env.timeZone);
    const dismissedYmd = employmentYmd(user.dismissed_at, env.timeZone);
    const days: Array<NormDay & { lateMinutes: number }> = monthDays.map((ymd) => {
      const rec = recMap.get(ymd);
      const def = defaultTimesheetDay({
        state: env.workdays,
        role: user.role,
        userId: user.id,
        ymd,
        hasGpsVisit: prep.visitKeys.has(`${user.id}:${ymd}`),
        hiredYmd,
        dismissedYmd,
        strictNonAgentAbsent: latenessRules.strictNonAgentAbsent && ymd <= cutoffYmd,
        hasPunch: Boolean(rec)
      });
      const resolved = resolveAttendanceCell(rec, def);
      return {
        date: ymd,
        status: resolved.status,
        source: resolved.source,
        manual: Boolean(rec && (rec.source === "manual" || rec.source === "request")),
        off_employment: def.off_employment && !rec,
        lateMinutes: rec?.late_minutes ?? 0
      };
    });

    if (user.role === "agent") {
      applyAgentNormForUser(prep.norm, user, days, env.workdays, year, month);
    }
    const withLate = applyLateAllowance(days, latenessRules);

    const daily = new Array<number | null>(31).fill(null);
    let worked = 0;
    for (let i = 0; i < withLate.length; i++) {
      const d = withLate[i]!;
      if (d.date > cutoffYmd) break;
      const wVal = statusWorkValue(d.status, {
        lateExcused: d.lateExcused,
        penalizeUnexcusedLateAsHalfDay: latenessRules.penalizeUnexcusedLateAsHalfDay
      });
      if (wVal > 0) {
        daily[i] = wVal;
        worked += wVal;
      } else if (!d.off_employment && !OFF_STATUSES.has(d.status)) {
        daily[i] = 0;
      }
    }
    out.set(user.id, { daily, worked: Math.round(worked * 100) / 100 });
  }
  return out;
}
