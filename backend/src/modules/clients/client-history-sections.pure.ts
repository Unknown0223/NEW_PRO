import {
  assignmentSnapshotsEqual,
  type AssignmentSnapshotSlot
} from "./client-assignment-history.pure";

/**
 * Mijoz tarixi bo'limlari. Har bo'lim o'zining tahrir ruxsati bilan bog'langan —
 * tiklash ham shu ruxsatni talab qiladi.
 */
export const HISTORY_SECTIONS = [
  "team",
  "territory",
  "category",
  "tip_format",
  "channel",
  "sklad_kassa",
  "dolg",
  "kategoriya_tovara",
  "kredit_limit",
  "tip_tseny",
  "active",
  "tags"
] as const;

export type HistorySection = (typeof HISTORY_SECTIONS)[number];
export type ScalarSection = Exclude<HistorySection, "team" | "tags">;

export function isHistorySection(value: string): value is HistorySection {
  return (HISTORY_SECTIONS as readonly string[]).includes(value);
}

/** Bo'lim → `clients` jadvalidagi ustunlar (holat shu ustunlar qiymatlaridan olinadi). */
export const SCALAR_SECTION_FIELDS: Record<ScalarSection, readonly string[]> = {
  territory: ["region", "district", "city", "neighborhood", "zone"],
  category: ["category"],
  tip_format: ["client_type_code", "client_format"],
  channel: ["sales_channel"],
  sklad_kassa: ["warehouse_id", "cash_desk_id"],
  dolg: ["allow_order_with_debt", "allow_consignment", "allow_consignment_with_debt"],
  kategoriya_tovara: ["product_category_ref"],
  kredit_limit: ["credit_limit"],
  tip_tseny: ["price_type"],
  active: ["is_active"]
};

const FIELD_TO_SECTION = new Map<string, ScalarSection>(
  (Object.keys(SCALAR_SECTION_FIELDS) as ScalarSection[]).flatMap((s) =>
    SCALAR_SECTION_FIELDS[s].map((f) => [f, s] as const)
  )
);

/** Yangilangan `clients` maydonlaridan qaysi bo'limlar o'zgarganini aniqlaydi. */
export function sectionsForClientFields(keys: Iterable<string>): ScalarSection[] {
  const out = new Set<ScalarSection>();
  for (const k of keys) {
    const s = FIELD_TO_SECTION.get(k);
    if (s) out.add(s);
  }
  return [...out];
}

/** Bo'limni tiklash uchun kerakli ruxsatlardan biri (anyOf). `active` — maqsad holatiga qarab. */
export function sectionPermissions(section: HistorySection, target?: unknown): readonly string[] {
  switch (section) {
    case "team":
      return ["clients.gr_komanda.update"];
    case "active": {
      const isActive = (target as { is_active?: unknown } | null)?.is_active === true;
      return isActive ? ["clients.klient.activate"] : ["clients.klient.deactivate"];
    }
    case "tags":
      return ["clients.gr_tegi.update"];
    case "territory":
      return ["clients.gr_territoriya.update"];
    case "category":
      return ["clients.gr_kategoriya.update"];
    case "tip_format":
      return ["clients.gr_tip_format.update"];
    case "channel":
      return ["clients.gr_kanal.update"];
    case "sklad_kassa":
      return ["clients.gr_sklad_kassa.update"];
    case "dolg":
      return ["clients.gr_dolg.update"];
    case "kategoriya_tovara":
      return ["clients.gr_kategoriya_tovara.update"];
    case "kredit_limit":
      return ["clients.gr_kredit_limit.update"];
    case "tip_tseny":
      return ["clients.gr_tip_tseny.update"];
  }
}

export type ScalarState = Record<string, string | number | boolean | null>;

function normalizeValue(v: unknown): string | number | boolean | null {
  if (v == null) return null;
  if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") return v;
  if (
    typeof v === "object" &&
    "toNumber" in v &&
    typeof (v as { toNumber: unknown }).toNumber === "function"
  ) {
    return (v as { toNumber: () => number }).toNumber();
  }
  return String(v);
}

/** Qatordan bo'lim holati; qator yo'q bo'lsa `null`. Decimal → number, boshqalar JSON-xavfsiz. */
export function scalarStateFromRow(
  section: ScalarSection,
  row: Record<string, unknown> | null
): ScalarState | null {
  if (!row) return null;
  const out: ScalarState = {};
  for (const f of SCALAR_SECTION_FIELDS[section]) out[f] = normalizeValue(row[f]);
  return out;
}

function canonical(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(canonical);
  if (v && typeof v === "object") {
    const rec = v as Record<string, unknown>;
    return Object.fromEntries(
      Object.keys(rec)
        .sort()
        .map((k) => [k, canonical(rec[k])])
    );
  }
  return v;
}

function jsonEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));
}

export function sectionStateEqual(section: HistorySection, a: unknown, b: unknown): boolean {
  if (section === "team") {
    return assignmentSnapshotsEqual(
      (a ?? []) as AssignmentSnapshotSlot[],
      (b ?? []) as AssignmentSnapshotSlot[]
    );
  }
  return jsonEqual(a, b);
}

export type SectionHistoryEntry = { id: number; before: unknown | null; approximate: boolean };
export type SectionRestoreStatus = "ok" | "noop" | "changed_since" | "approximate";
export type SectionRestorePlan = { status: SectionRestoreStatus; target: unknown | null };

/**
 * Tanlangan yozuvlar (bitta mijoz + bo'lim) bo'yicha tiklash rejasi.
 * - Maqsad: eng birinchi tanlangan yozuvning `before` holati (undan keyingi hammasi bekor bo'ladi).
 * - `changed_since`: joriy holat tarixdagi oxirgi `after` ga teng emas — tarixdan tashqarida o'zgargan.
 */
export function planSectionRestore(
  section: HistorySection,
  selected: readonly SectionHistoryEntry[],
  latestAfter: unknown,
  current: unknown
): SectionRestorePlan {
  const sorted = [...selected].sort((x, y) => x.id - y.id);
  const first = sorted[0];
  if (!first || first.before == null || sorted.some((e) => e.approximate)) {
    return { status: "approximate", target: null };
  }
  if (!sectionStateEqual(section, current, latestAfter)) {
    return { status: "changed_since", target: null };
  }
  if (sectionStateEqual(section, current, first.before)) {
    return { status: "noop", target: first.before };
  }
  return { status: "ok", target: first.before };
}
