/** Kadr o'tkazish: oylik qaysi oydan va sinov muddati sanalari (sof). */

/** Lavozim darajasi — faqat «pastga tushish» ni aniqlash uchun. Ro'yxatda yo'q rol = 1. */
const ROLE_RANK: Record<string, number> = {
  director: 6,
  sales_director: 5,
  commercial_director: 5,
  regional_manager: 4,
  manager: 3,
  supervisor: 3,
  warehouse_manager: 3,
  accountant: 2,
  hr: 2,
  auditor: 2,
  operator: 2,
  logist: 2,
  dispatcher: 2
};

const rank = (role: string) => ROLE_RANK[role] ?? 1;

export function isDemotion(fromRole: string, toRole: string): boolean {
  return rank(toRole) < rank(fromRole);
}

/** `YYYY-MM`: yuqoriga — o'tkazish oyi; pastga — keyingi oy (6-savol). */
export function payrollEffectiveMonth(effectiveDate: Date, demotion: boolean): string {
  const y = effectiveDate.getUTCFullYear();
  const m = effectiveDate.getUTCMonth() + (demotion ? 1 : 0);
  const d = new Date(Date.UTC(y, m, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export type RoleHistoryForSalary = {
  from_role: string;
  to_role: string;
  effective_date: Date;
};

/**
 * Shu oy oyligi qaysi rol bo'yicha: pastga tushish keyingi oydan kuchga kiradi (6-savol).
 * Tarix bo'sh bo'lsa joriy rol.
 */
export function salaryRoleForMonth(
  currentRole: string,
  history: RoleHistoryForSalary[],
  year: number,
  month: number
): string {
  const ym = `${year}-${String(month).padStart(2, "0")}`;
  const sorted = [...history].sort((a, b) => b.effective_date.getTime() - a.effective_date.getTime());
  let role = currentRole;
  for (const h of sorted) {
    const payYm = payrollEffectiveMonth(h.effective_date, isDemotion(h.from_role, h.to_role));
    if (payYm > ym) role = h.from_role;
    else break;
  }
  return role;
}

export type PayrollMonthSegment = { segment: number; from_day: number; to_day: number; role: string };

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Oy o'rtasida yuqoriga o'tish — ikki qator; pastga — shu oy eski rol, bo'linmaydi. */
export function payrollMonthSegments(
  currentRole: string,
  history: RoleHistoryForSalary[],
  year: number,
  month: number
): PayrollMonthSegment[] {
  const last = daysInMonth(year, month);
  const inMonth = [...history]
    .filter((h) => {
      const d = h.effective_date;
      return d.getUTCFullYear() === year && d.getUTCMonth() + 1 === month;
    })
    .sort((a, b) => a.effective_date.getTime() - b.effective_date.getTime());
  const promo = inMonth.find((h) => !isDemotion(h.from_role, h.to_role) && h.effective_date.getUTCDate() > 1);
  if (promo) {
    const day = promo.effective_date.getUTCDate();
    return [
      { segment: 0, from_day: 1, to_day: day - 1, role: promo.from_role },
      { segment: 1, from_day: day, to_day: last, role: promo.to_role }
    ];
  }
  return [{ segment: 0, from_day: 1, to_day: last, role: salaryRoleForMonth(currentRole, history, year, month) }];
}

/** Faol segmentlar qolmagan eski qatorlar (odatda 1). */
export function leftoverPayrollSegments(active: readonly number[]): number[] {
  const keep = new Set(active);
  return [1].filter((s) => !keep.has(s));
}

export function scaleKpiByShare(
  m: { cost: number; count: number; volume: number; acb: number; order_count: number },
  share: number
): { cost: number; count: number; volume: number; acb: number; order_count: number } {
  const r = (n: number) => Math.round(n * share * 100) / 100;
  return { cost: r(m.cost), count: r(m.count), volume: r(m.volume), acb: r(m.acb), order_count: r(m.order_count) };
}

export function probationEndDate(effectiveDate: Date, days: number): Date | null {
  if (!Number.isInteger(days) || days <= 0) return null;
  return new Date(effectiveDate.getTime() + days * 86_400_000);
}

const REMIND_BEFORE_MS = 7 * 86_400_000;

/** Qaysi eslatma kerak: tugashiga 7 kun qolganda `ending`, tugaganda `ended`; har biri bir marta. */
export function probationReminderDue(
  end: Date,
  now: Date,
  remindedAt: Date | null,
  endedNotifiedAt: Date | null
): "ending" | "ended" | null {
  if (now.getTime() >= end.getTime()) return endedNotifiedAt ? null : "ended";
  if (now.getTime() >= end.getTime() - REMIND_BEFORE_MS) return remindedAt ? null : "ending";
  return null;
}
