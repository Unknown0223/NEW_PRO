/**
 * AI foydalanish anomaliyalari (sof).
 *
 * Ikki qoida:
 *  - `burst` — bir akkaunt 1 soat ichida `burstPerHour` dan ko‘p so‘rov yubordi;
 *  - `night` — ish vaqtidan tashqari (22:00–06:00, Toshkent) 5+ so‘rov.
 *
 * Natija admin panelida ogohlantirish sifatida ko‘rinadi; auditga ham yoziladi.
 */

export type AnomalyKind = "burst" | "night";

export type AnomalyInputRow = {
  id: number;
  actorId: number | null;
  login: string | null;
  createdAt: string;
};

export type Anomaly = {
  kind: AnomalyKind;
  actorId: number | null;
  login: string;
  count: number;
  /** Masalan «12:10–13:10». */
  window: string;
  /** Qisqa izoh (o‘zbekcha). */
  note: string;
};

export type AnomalyOptions = {
  burstPerHour?: number;
  nightMin?: number;
  nightFrom?: number;
  nightTo?: number;
  now?: Date;
};

const DEFAULTS = {
  burstPerHour: 20,
  nightMin: 5,
  nightFrom: 22,
  nightTo: 6
};

/** Toshkent bo‘yicha soat (0–23). */
export function hourInTashkent(iso: string): number {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 0;
  const value = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Tashkent",
    hour: "2-digit",
    hour12: false
  }).format(date);
  const hour = Number(value);
  return Number.isFinite(hour) ? hour % 24 : 0;
}

/** Tunda bo‘lganmi (22:00–06:00). */
export function isNightHour(hour: number, from = DEFAULTS.nightFrom, to = DEFAULTS.nightTo): boolean {
  return from > to ? hour >= from || hour < to : hour >= from && hour < to;
}

function hhmm(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "--:--";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Tashkent",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(date);
}

/** Bir soatlik oynada eng ko‘p so‘rovni topadi. */
function maxInHour(rows: AnomalyInputRow[]): { count: number; first: string; last: string } {
  const sorted = [...rows].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  let best = { count: 0, first: "", last: "" };
  for (let i = 0; i < sorted.length; i += 1) {
    const start = new Date(sorted[i].createdAt).getTime();
    if (Number.isNaN(start)) continue;
    let count = 0;
    let last = sorted[i].createdAt;
    for (let j = i; j < sorted.length; j += 1) {
      const at = new Date(sorted[j].createdAt).getTime();
      if (Number.isNaN(at) || at - start > 3_600_000) break;
      count += 1;
      last = sorted[j].createdAt;
    }
    if (count > best.count) best = { count, first: sorted[i].createdAt, last };
  }
  return best;
}

/** Qatorlardan anomaliyalarni ajratadi. */
export function detectAnomalies(
  rows: ReadonlyArray<AnomalyInputRow>,
  options: AnomalyOptions = {}
): Anomaly[] {
  const burstPerHour = options.burstPerHour ?? DEFAULTS.burstPerHour;
  const nightMin = options.nightMin ?? DEFAULTS.nightMin;
  const byActor = new Map<string, AnomalyInputRow[]>();
  for (const row of rows) {
    const key = row.actorId ? `u${row.actorId}` : `s${row.login ?? "?"}`;
    const list = byActor.get(key) ?? [];
    list.push(row);
    byActor.set(key, list);
  }

  const found: Anomaly[] = [];
  for (const list of byActor.values()) {
    const first = list[0];
    const login = first.login ?? (first.actorId ? `#${first.actorId}` : "tizim");
    const burst = maxInHour(list);
    if (burst.count >= burstPerHour) {
      found.push({
        kind: "burst",
        actorId: first.actorId,
        login,
        count: burst.count,
        window: `${hhmm(burst.first)}–${hhmm(burst.last)}`,
        note: `Bir soatda ${burst.count} ta so‘rov — odatdagidan ko‘p`
      });
    }
    const nightRows = list.filter((row) =>
      isNightHour(hourInTashkent(row.createdAt), options.nightFrom, options.nightTo)
    );
    if (nightRows.length >= nightMin) {
      found.push({
        kind: "night",
        actorId: first.actorId,
        login,
        count: nightRows.length,
        window: `${hhmm(nightRows[0].createdAt)}–${hhmm(nightRows[nightRows.length - 1].createdAt)}`,
        note: `Ish vaqtidan tashqari ${nightRows.length} ta so‘rov (22:00–06:00)`
      });
    }
  }

  return found.sort((a, b) => b.count - a.count);
}

/** Anomaliya uchun barqaror kalit (kunlik bir marta audit yozish uchun). */
export function anomalyKey(anomaly: Anomaly, day: string): string {
  return `anomaly:${day}:${anomaly.kind}:${anomaly.actorId ?? "sys"}`;
}
