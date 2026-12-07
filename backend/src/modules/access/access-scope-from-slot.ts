import { uniquePositiveIds } from "./access-staff-scope";

/**
 * Dostup filial linklari asosiy chegara (kassa/ombor bilan bir xil).
 * — linklar bor → faqat ular (slot begona filialni ochmasin / Dostupni siqmasin)
 * — linklar yo‘q → slot
 */
export function mergeBranchCodesForScope(
  fromLinks: string[],
  fromSlot: { branch_code?: string | null; branch_codes?: string[] | null } | null | undefined
): string[] {
  const linkCodes = [...new Set(fromLinks.map((c) => c.trim()).filter(Boolean))];
  if (linkCodes.length > 0) return linkCodes;
  const out = new Set<string>();
  if (fromSlot) {
    const primary = fromSlot.branch_code?.trim();
    if (primary) out.add(primary);
    for (const c of fromSlot.branch_codes ?? []) {
      const t = String(c).trim();
      if (t) out.add(t);
    }
  }
  return [...out];
}

/** Filial nomini solishtirish kaliti: «Farg'ona» = «Fargona» = «FARG`ONA». */
export function normalizeBranchKey(raw: string | null | undefined): string {
  return (raw ?? "")
    .toLowerCase()
    .replace(/['`ʻʼ‘’´"]/g, "")
    .replace(/[\s_-]+/g, "")
    .trim();
}

/** `branch` maydonida bir nechta filial bo‘lishi mumkin («A, B»). */
export function branchFieldMatchesKeys(raw: string | null | undefined, keys: ReadonlySet<string>): boolean {
  if (!raw || keys.size === 0) return false;
  return raw.split(/[,;|]/).some((part) => {
    const k = normalizeBranchKey(part);
    return k.length > 0 && keys.has(k);
  });
}

/** Slot territories + user.territory — string match uchun terminlar. */
const GENERIC_TERRITORY_TOKENS = new Set(
  [
    "viloyati",
    "viloyat",
    "область",
    "oblast",
    "region",
    "zona",
    "zone",
    "shahar",
    "город",
    "city",
    "tuman",
    "district",
    "south",
    "west",
    "east",
    "north",
    "south west",
    "south-west",
    "north west",
    "north-east"
  ].map((s) => s.toLowerCase())
);

/**
 * Geo/hodim qidiruvi uchun terminlar.
 * «Zona / Oblast / Shahar» da birinchi segment (zona) QO‘SHILMAYDI —
 * aks holda South West → Andijon+Xorazm hammasi chiqadi.
 */
export function mergeTerritoryTermsForScope(
  userTerritory: string | null | undefined,
  fromSlot: { territory?: string | null; territories?: string[] | null } | null | undefined
): string[] {
  const out = new Set<string>();
  const add = (raw: string | null | undefined) => {
    const t = (raw ?? "").trim();
    if (!t) return;
    const parts = t
      .split(/[|/·•]/)
      .map((p) => p.trim())
      .filter((p) => p.length >= 2 && !GENERIC_TERRITORY_TOKENS.has(p.toLowerCase()));

    if (parts.length >= 2) {
      // To‘liq yo‘l — aniq match; zona (parts[0]) geo qidiruvga kirmaydi
      out.add(t);
      for (const part of parts.slice(1)) {
        out.add(part);
        const words = part.split(/\s+/).map((w) => w.trim()).filter(Boolean);
        if (words.length >= 2) {
          const head = words[0]!;
          if (head.length >= 3 && !GENERIC_TERRITORY_TOKENS.has(head.toLowerCase())) {
            out.add(head);
          }
        }
      }
      return;
    }

    if (parts.length === 1) {
      out.add(parts[0]!);
      return;
    }
    if (!GENERIC_TERRITORY_TOKENS.has(t.toLowerCase())) out.add(t);
  };
  add(userTerritory);
  if (fromSlot) {
    add(fromSlot.territory);
    for (const t of fromSlot.territories ?? []) add(String(t));
  }
  return [...out];
}

/**
 * Dostup linklari asosiy chegara.
 * — linklar bor → faqat ular (slot kengaytirmasin va Dostupni «joriy ish o‘rni» bilan siqmasin)
 * — linklar yo‘q → slot (ish o‘rni)
 * Aks holda operator slotida bitta kassa bo‘lsa Dostupdagi qolgan kassalar yo‘qolardi
 * (Nomonjon: Xorazm+Qoqon+Sidka → faqat Xorazm).
 */
export function mergeWarehouseIdsForScope(
  fromLinks: number[],
  fromSlot: { warehouse_id?: number | null; warehouse_ids?: number[] | null } | null | undefined
): number[] {
  const linkIds = uniquePositiveIds(fromLinks);
  if (linkIds.length > 0) return linkIds;
  const slotIds: number[] = [];
  if (fromSlot) {
    if (fromSlot.warehouse_id != null) slotIds.push(fromSlot.warehouse_id);
    for (const id of fromSlot.warehouse_ids ?? []) slotIds.push(id);
  }
  return uniquePositiveIds(slotIds);
}

export function mergeCashDeskIdsForScope(
  fromLinks: number[],
  fromSlot: { cash_desk_id?: number | null; cash_desk_ids?: number[] | null } | null | undefined
): number[] {
  const linkIds = uniquePositiveIds(fromLinks);
  if (linkIds.length > 0) return linkIds;
  const slotIds: number[] = [];
  if (fromSlot) {
    if (fromSlot.cash_desk_id != null) slotIds.push(fromSlot.cash_desk_id);
    for (const id of fromSlot.cash_desk_ids ?? []) slotIds.push(id);
  }
  return uniquePositiveIds(slotIds);
}

/** Geo manbalar (hudud + filial) — birlashma; hodim kesishmasi alohida. */
export function mergeGeoStaffIds(...groups: number[][]): number[] {
  return uniquePositiveIds(groups.flat());
}

/**
 * Filial kodlari ∪ ombor biriktirishlari — bitta geo o‘lcham (OR).
 * Aks holda ombor bog‘langan bo‘lsa ham faqat `branch_code` (masalan «004»)
 * kesishmada qolib, ombordagi biriktirilgan agentlar ko‘rinmaydi.
 */
export function composeBranchWarehouseStaffDimension(input: {
  branchCodes: string[];
  branchStaffIds: number[];
  warehouseIds: number[];
  warehouseStaffIds: number[];
}): { bound: boolean; staffIds: number[] } {
  const codes = input.branchCodes.map((c) => c.trim()).filter(Boolean);
  const warehouses = uniquePositiveIds(input.warehouseIds);
  return {
    bound: codes.length > 0 || warehouses.length > 0,
    staffIds: mergeGeoStaffIds(input.branchStaffIds, input.warehouseStaffIds)
  };
}

const OBLAST_MARKERS = new Set(["viloyati", "viloyat", "область", "oblast"]);

/**
 * «NAMANGAN VILOYATI» → filial kaliti `namangan`.
 * Tuman («CHORTOQ», «NAMANGAN SHAHAR») filialni ochmaydi.
 * Hudud matni bo‘sh supervisor shu filialda qoladi.
 */
export function oblastBranchKeysFromTerritoryNames(names: string[]): string[] {
  const keys = new Set<string>();
  for (const raw of names) {
    const parts = raw
      .trim()
      .split(/\s+/)
      .map((p) => p.trim())
      .filter(Boolean);
    if (parts.length < 2) continue;
    const marker = parts.some((p) => OBLAST_MARKERS.has(p.toLowerCase()));
    if (!marker) continue;
    const head = parts.find((p) => !OBLAST_MARKERS.has(p.toLowerCase()));
    if (!head || head.length < 4) continue;
    const key = normalizeBranchKey(head);
    if (key.length >= 4) keys.add(key);
  }
  return [...keys].sort();
}

/** Ombor code/name filial kalitlariga mos keladimi («001», «Xorazm», «f5-WH»). */
export function warehouseMatchesBranchKeys(
  wh: { code?: string | null; name?: string | null },
  keys: ReadonlySet<string>
): boolean {
  if (keys.size === 0) return false;
  const code = normalizeBranchKey(wh.code);
  const name = normalizeBranchKey(wh.name);
  return (code.length > 0 && keys.has(code)) || (name.length > 0 && keys.has(name));
}
