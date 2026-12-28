/** История изменений клиентов — vaqt chiplari va manba ranglari (Toshkent, UTC+5, DST yo'q). */

const TASHKENT_OFFSET_MS = 5 * 3_600_000;

function tashkentParts(d: Date) {
  const t = new Date(d.getTime() + TASHKENT_OFFSET_MS);
  const p2 = (n: number) => String(n).padStart(2, "0");
  return {
    year: t.getUTCFullYear(),
    day: `${p2(t.getUTCDate())}.${p2(t.getUTCMonth() + 1)}`,
    ymd: t.toISOString().slice(0, 10),
    hm: `${p2(t.getUTCHours())}:${p2(t.getUTCMinutes())}`,
    s: p2(t.getUTCSeconds())
  };
}

/** Ixcham chip: bugun — `14:32`, shu yil — `03.12 09:07`, boshqa yil — `09.01.25 05:00`. */
export function chipTime(iso: string, now: Date = new Date()): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const p = tashkentParts(d);
  const n = tashkentParts(now);
  if (p.ymd === n.ymd) return p.hm;
  if (p.year === n.year) return `${p.day} ${p.hm}`;
  return `${p.day}.${String(p.year).slice(2)} ${p.hm}`;
}

/** Tooltip uchun to'liq vaqt: `22.12.2026 14:32:10`. */
export function fullTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const p = tashkentParts(d);
  return `${p.day}.${p.year} ${p.hm}:${p.s}`;
}

const SOURCE_TONES: Record<string, string> = {
  group_processing: "border-violet-200 bg-violet-50 text-violet-800",
  card: "border-sky-200 bg-sky-50 text-sky-800",
  import: "border-amber-200 bg-amber-50 text-amber-800",
  restore: "border-emerald-200 bg-emerald-50 text-emerald-800",
  other: "border-slate-200 bg-slate-50 text-slate-700"
};

/** Manba bo'yicha chip rangi (Tailwind klasslari). */
export function sourceTone(source: string): string {
  return SOURCE_TONES[source] ?? SOURCE_TONES.other;
}

/** Chiplarni `limit` gacha ko'rsatadi; qolgani (server yashirganlari bilan) `+N`. */
export function splitChips<T>(
  items: T[],
  limit: number,
  serverHidden: number
): { shown: T[]; hidden: number } {
  const shown = items.slice(0, limit);
  return { shown, hidden: items.length - shown.length + serverHidden };
}
