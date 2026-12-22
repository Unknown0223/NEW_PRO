/**
 * «Tasdiqlash kartasi» uchun o‘zgarishlar (eski → yangi) — sof.
 *
 * Maqsad: foydalanuvchi tasdiqlashdan oldin nima o‘zgarishini oddiy tilda
 * ko‘rsin. Masalan: «Narx: 12 000 → 15 000».
 */

export type AiChange = {
  /** Inson o‘qiydigan maydon nomi: «Narx», «Holat», «Rol». */
  field: string;
  from: string;
  to: string;
};

/** Maydon nomlari lug‘ati (kod → odam tili). */
const FIELD_LABELS: Record<string, string> = {
  price: "Narx",
  price_type: "Narx turi",
  price_type_id: "Narx turi",
  amount: "Summa",
  amount_tiyin: "Summa",
  debt: "Qarz",
  status: "Holat",
  active: "Faol",
  enabled: "Yoqilgan",
  role: "Rol",
  permissions: "Ruxsatlar",
  comment: "Izoh",
  note: "Izoh",
  name: "Nom",
  full_name: "F.I.Sh.",
  phone: "Telefon",
  address: "Manzil",
  quantity: "Soni",
  qty: "Soni",
  total: "Jami",
  warehouse: "Ombor",
  warehouse_id: "Ombor",
  client: "Mijoz",
  client_id: "Mijoz",
  task: "Vazifa",
  title: "Nomi",
  due_date: "Muddat",
  assigned_to: "Mas’ul",
  region: "Hudud",
  agent: "Agent",
  bonus: "Bonus",
  discount: "Chegirma"
};

/** Texnik kalitlar — diffga tushmaydi. */
const SKIP_KEYS = new Set([
  "id",
  "tenant_id",
  "user_id",
  "token",
  "limit",
  "page",
  "cursor",
  "params",
  "calls",
  "resolved",
  "preview",
  "dry_run",
  "confirm"
]);

const OLD_KEYS = ["from", "old", "old_value", "before", "current", "was"];
const NEW_KEYS = ["to", "new", "new_value", "after", "target", "next"];

/** `price_type_id` → «Narx turi» (lug‘atda bo‘lmasa — bo‘shliqlar bilan). */
export function fieldLabel(key: string): string {
  const known = FIELD_LABELS[key];
  if (known) return known;
  const words = key.replace(/_(id|tiyin|code)$/i, "").replace(/_/g, " ").trim();
  if (!words) return key;
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Qiymatni odam o‘qiydigan matnga aylantiradi. */
export function displayValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "ha" : "yo‘q";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "—";
  if (Array.isArray(value)) {
    return value.length ? value.map((v) => displayValue(v)).join(", ") : "—";
  }
  if (typeof value === "object") {
    const obj = value as Record<string, unknown>;
    const label = obj.name ?? obj.label ?? obj.login ?? obj.title;
    if (typeof label === "string" && label.trim()) return label.trim();
    return "—";
  }
  return String(value);
}

function isRelationKey(key: string): boolean {
  return /(_id|_ids)$/.test(key) || key === "ids";
}

/**
 * Parametrlardan o‘zgarishlarni yasaydi.
 *
 * 1) `{ from, to }` / `{ old, new }` juftligi bo‘lsa — bitta o‘zgarish;
 * 2) `{ updates: {...} }` yoki `{ values: {...} }` bo‘lsa — har bir maydon;
 * 3) oddiy skalyar parametrlar — «— → qiymat» (yaratish holati).
 */
export function diffFromParams(
  params: Record<string, unknown>,
  labels: Record<string, string> = {}
): AiChange[] {
  const name = (key: string) => labels[key] ?? fieldLabel(key);
  const changes: AiChange[] = [];

  const nested = (params.updates ?? params.values ?? params.fields) as Record<string, unknown> | undefined;
  if (nested && typeof nested === "object" && !Array.isArray(nested)) {
    for (const [key, value] of Object.entries(nested)) {
      if (SKIP_KEYS.has(key) || isRelationKey(key)) continue;
      changes.push({ field: name(key), from: "—", to: displayValue(value) });
    }
    if (changes.length) return changes.slice(0, 8);
  }

  const oldKey = OLD_KEYS.find((k) => k in params);
  const newKey = NEW_KEYS.find((k) => k in params);
  if (oldKey && newKey) {
    const fieldKey = Object.keys(params).find((k) => !OLD_KEYS.includes(k) && !NEW_KEYS.includes(k) && !SKIP_KEYS.has(k));
    return [
      {
        field: fieldKey ? name(fieldKey) : "Qiymat",
        from: displayValue(params[oldKey]),
        to: displayValue(params[newKey])
      }
    ];
  }

  for (const [key, value] of Object.entries(params)) {
    if (SKIP_KEYS.has(key) || OLD_KEYS.includes(key) || NEW_KEYS.includes(key)) continue;
    if (isRelationKey(key)) continue;
    if (value && typeof value === "object" && !Array.isArray(value)) continue;
    if (Array.isArray(value) && value.length > 6) continue;
    changes.push({ field: name(key), from: "—", to: displayValue(value) });
  }
  return changes.slice(0, 8);
}

/**
 * Tool natijasi (preview jadvali) ustidan diff: old/new juft ustunlari
 * bo‘lsa har bir qator uchun o‘zgarish yasaladi. Bo‘lmasa — `params` diffi.
 */
export function diffForPreview(input: {
  params: Record<string, unknown>;
  columns?: string[];
  rows?: string[][];
  labels?: Record<string, string>;
}): AiChange[] {
  const columns = input.columns ?? [];
  const rows = input.rows ?? [];
  const norm = (value: string) => String(value ?? "").toLowerCase().trim();
  const oldIdx = columns.findIndex((c) => ["eski", "old", "avval", "было"].includes(norm(c)));
  const newIdx = columns.findIndex((c) => ["yangi", "new", "hozir", "стало"].includes(norm(c)));
  if (oldIdx >= 0 && newIdx >= 0 && rows.length) {
    const labelIdx = columns.findIndex((_, i) => i !== oldIdx && i !== newIdx);
    return rows.slice(0, 8).map((row) => ({
      field: labelIdx >= 0 ? String(row[labelIdx] ?? "Qiymat") : "Qiymat",
      from: String(row[oldIdx] ?? "—"),
      to: String(row[newIdx] ?? "—")
    }));
  }
  return diffFromParams(input.params, input.labels);
}

/** Bir qatorli xulosa: «Narx: 12 000 → 15 000; Holat: — → faol». */
export function changesSummary(changes: ReadonlyArray<AiChange>, max = 3): string {
  if (!changes.length) return "";
  const parts = changes.slice(0, max).map((c) => `${c.field}: ${c.from} → ${c.to}`);
  const rest = changes.length - max;
  return rest > 0 ? `${parts.join("; ")}; yana ${rest} ta` : parts.join("; ");
}
