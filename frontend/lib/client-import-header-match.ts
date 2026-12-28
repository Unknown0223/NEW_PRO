import { CLIENT_IMPORT_MAPPABLE_FIELDS } from "./client-import-fields";

const VALID_KEYS = new Set(CLIENT_IMPORT_MAPPABLE_FIELDS.map((f) => f.key));

/** Backend `HEADER_ALIASES` bilan mos (avtomatik moslash uchun). */
const HEADER_ALIASES: Record<string, string> = {
  nom: "name",
  nomi: "name",
  mijoz: "name",
  mijoz_nomi: "name",
  telefon: "phone",
  tel: "phone",
  manzil: "address",
  kategoriya: "category_name",
  kredit: "credit_limit",
  kredit_limiti: "credit_limit",
  faol: "is_active",
  masul: "responsible_person",
  masul_shaxs: "responsible_person",
  orientir: "landmark",
  stir: "inn",
  logistika: "logistics_service",
  litsenziya_muddati: "license_until",
  ish_vaqti: "working_hours",
  viloyat: "region",
  tuman: "district",
  shahar: "city",
  gorod: "city",
  город: "city",
  city: "city",
  mahalla: "neighborhood",
  kocha: "street",
  uy: "house_number",
  xonadon: "apartment",
  gps: "gps_text",
  izoh: "notes",
  format: "client_format_name",
  legal_name: "legal_name",
  yuridik_nomi: "legal_name",
  имя: "name",
  название: "name",
  наименование: "name",
  наименование_полное: "name",
  наименование_клиента: "name",
  наименование_контрагента: "name",
  контрагент: "name",
  организация: "name",
  покупатель: "name",
  клиент: "name",
  фио: "name",
  телефон: "phone",
  адрес: "address",
  категория: "category_name",
  категория_клиента: "category_name",
  категория_клиента_код: "category_code",
  кредит: "credit_limit",
  кредитный_лимит: "credit_limit",
  активен: "is_active",
  активный: "is_active",
  ответственный: "responsible_person",
  ориентир: "landmark",
  инн: "inn",
  юридическое_название: "legal_name",
  юр_название: "legal_name",
  полное_наименование: "legal_name",
  регион: "region",
  область: "region",
  район: "district",
  зона: "zone",
  город_туман: "city",
  тип_клиента_код: "client_type_code",
  тип_клиента: "client_type_name",
  код_типа_клиента: "client_type_code",
  формат_код: "client_format_code",
  формат_клиента: "client_format_name",
  торговый_канал: "sales_channel_name",
  торговый_канал_код: "sales_channel_code",
  канал_продаж: "sales_channel_name",
  канал_продаж_код: "sales_channel_code",
  savdo_kanali: "sales_channel_name",
  sales_channel: "sales_channel_name",
  улица: "street",
  дом: "house_number",
  квартира: "apartment",
  примечание: "notes",
  комментарий: "notes",
  контактное_лицо: "responsible_person",
  контакт: "responsible_person",
  ид_клиента: "client_code",
  id_клиента: "client_code",
  ид: "client_db_id",
  id: "client_db_id",
  db_id: "client_db_id",
  client_id: "client_db_id",
  client_db_id: "client_db_id",
  идентификатор: "client_db_id",
  код_клиента: "client_code",
  клиент_код: "client_code",
  код: "client_code",
  пинфл: "client_pinfl",
  широта: "latitude",
  долгота: "longitude",
  город_код: "city_code",
  категория_продукции: "product_category_ref",
  категория_товара: "product_category_ref"
};

function normalizeHeaderLabel(h: string): string {
  return h
    .replace(/^\uFEFF/, "")
    .trim()
    .replace(/\u00a0/g, " ")
    .toLowerCase()
    .replace(/[()]/g, "")
    .replace(/\s*[/\\]+\s*/g, "_")
    .replace(/\s+/g, "_")
    .replace(/[_-]{2,}/g, "_")
    .replace(/^_+|_+$/g, "")
    .replace(/[''`«»]/g, "");
}

function parseImportSlotFromHeader(
  n: string,
  stem: "агент" | "экспедитор" | "доставщик"
): number | null {
  const m = new RegExp(`^${stem}_?(\\d+)$`).exec(n);
  if (m) {
    const slot = Number.parseInt(m[1], 10);
    if (Number.isFinite(slot) && slot >= 1 && slot <= AGENT_IMPORT_SLOTS) return slot;
  }
  if (stem === "экспедитор") {
    const mShort =
      /^эксп(?:[._]+|\s*)(\d+)$/.exec(n) ||
      /^эксп(\d+)$/.exec(n);
    if (mShort) {
      const slot = Number.parseInt(mShort[1], 10);
      if (Number.isFinite(slot) && slot >= 1 && slot <= AGENT_IMPORT_SLOTS) return slot;
    }
  }
  return null;
}

function isBareRepeatingAssignmentHeader(n: string): "agent" | "days" | "expeditor" | null {
  if (n === "агент" || n === "agent") return "agent";
  if (
    n === "агент_день" ||
    n === "агент_дни" ||
    n === "агент_день_посещения" ||
    n === "агент_дни_посещения"
  ) {
    return "days";
  }
  if (
    n === "экспедитор" ||
    n === "экспедиторы" ||
    n === "доставщик" ||
    n === "доставщики" ||
    n === "эксп"
  ) {
    return "expeditor";
  }
  return null;
}

function parseImportAgentDaysSlotFromHeader(n: string): number | null {
  const m1 = /^агент_?(\d+)_?(день|дни|день_посещения|дни_посещения)$/.exec(n);
  if (m1) {
    const slot = Number.parseInt(m1[1], 10);
    if (Number.isFinite(slot) && slot >= 1 && slot <= AGENT_IMPORT_SLOTS) return slot;
  }
  const mDay = /^(день|дни)_?(\d+)$/.exec(n);
  if (mDay) {
    const slot = Number.parseInt(mDay[2], 10);
    if (Number.isFinite(slot) && slot >= 1 && slot <= AGENT_IMPORT_SLOTS) return slot;
  }
  const mVisit = /^(день|дни)_посещения_?(\d+)$/.exec(n);
  if (mVisit) {
    const slot = Number.parseInt(mVisit[2], 10);
    if (Number.isFinite(slot) && slot >= 1 && slot <= AGENT_IMPORT_SLOTS) return slot;
  }
  if (n === "день" || n === "дни" || n === "день_посещения" || n === "дни_посещения") return 1;
  return null;
}

export function headerToClientImportKey(header: string): string | null {
  const n = normalizeHeaderLabel(header);
  if (!n) return null;
  if (HEADER_ALIASES[n]) {
    const k = HEADER_ALIASES[n];
    if (VALID_KEYS.has(k)) return k;
  }
  if (VALID_KEYS.has(n)) return n;
  return null;
}

const AGENT_IMPORT_SLOTS = 10;

/** «Агент 1», «Агент 1 день», «Экспедитор 1» — backend `import_agent_*` kalitlari. */
export function headerToAgentImportKey(header: string): string | null {
  const n = normalizeHeaderLabel(header);
  if (isBareRepeatingAssignmentHeader(n)) return null;
  const agentSlot = parseImportSlotFromHeader(n, "агент");
  if (agentSlot != null) return `import_agent_${agentSlot}`;
  const daySlot = parseImportAgentDaysSlotFromHeader(n);
  if (daySlot != null) return `import_agent_${daySlot}_days`;
  const expeditorSlot = parseImportSlotFromHeader(n, "экспедитор");
  if (expeditorSlot != null) return `import_expeditor_${expeditorSlot}`;
  const dostavSlot = parseImportSlotFromHeader(n, "доставщик");
  if (dostavSlot != null) return `import_expeditor_${dostavSlot}`;
  return null;
}

/** Sarlavha qatoridan avtomatik moslash (birinchi mos + SD raqamsiz «Агент» takrorlari). */
export function suggestColumnMapping(headerCells: string[]): Record<string, number> {
  const out: Record<string, number> = {};
  let bareAgent = 0;
  let bareDay = 0;
  let bareExp = 0;
  headerCells.forEach((raw, idx) => {
    const label = String(raw ?? "").trim();
    if (!label) return;
    const n = normalizeHeaderLabel(label);
    const bare = isBareRepeatingAssignmentHeader(n);
    if (bare === "agent") {
      bareAgent += 1;
      if (bareAgent <= AGENT_IMPORT_SLOTS) out[`import_agent_${bareAgent}`] = idx;
      return;
    }
    if (bare === "days") {
      bareDay += 1;
      if (bareDay <= AGENT_IMPORT_SLOTS) out[`import_agent_${bareDay}_days`] = idx;
      return;
    }
    if (bare === "expeditor") {
      bareExp += 1;
      if (bareExp <= AGENT_IMPORT_SLOTS) out[`import_expeditor_${bareExp}`] = idx;
      return;
    }
    const key = headerToClientImportKey(label) ?? headerToAgentImportKey(label);
    if (key && out[key] === undefined) out[key] = idx;
  });
  return out;
}

export function scoreSuggestedImportMapping(map: Record<string, number>): number {
  let score = Object.keys(map).length;
  if (map.client_db_id != null) score += 100;
  if (map.name != null) score += 10;
  return score;
}

/** 3-qatorli SD shablonida maydonlar odatda 3-qatorda — eng boy sarlavhani tanlaydi. */
export function suggestHeaderRowOneBased(matrix: unknown[][], scanRows = 20): number {
  let best = 1;
  let bestScore = -1;
  const limit = Math.min(scanRows, matrix.length);
  for (let i = 0; i < limit; i++) {
    const row = matrix[i];
    if (!Array.isArray(row)) continue;
    const headers = row.map((c) => (c == null ? "" : String(c)));
    const score = scoreSuggestedImportMapping(suggestColumnMapping(headers));
    if (score > bestScore) {
      bestScore = score;
      best = i + 1;
    }
  }
  return best;
}

export function mergeAutoClientImportColumns(
  fileHeaders: string[],
  columnMap: Record<string, number>
): Record<string, number> {
  const auto = suggestColumnMapping(fileHeaders);
  const out = { ...columnMap };
  for (const [key, idx] of Object.entries(auto)) {
    if (out[key] === undefined) out[key] = idx;
  }
  return out;
}

export function rowToHeaderLabels(row: unknown[] | undefined, maxCols = 80): string[] {
  if (!Array.isArray(row)) return [];
  const labels: string[] = [];
  const n = Math.min(row.length, maxCols);
  for (let i = 0; i < n; i++) {
    const c = row[i];
    if (c == null || c === "") labels.push(`Столбец ${i + 1}`);
    else labels.push(String(c).trim() || `Столбец ${i + 1}`);
  }
  return labels;
}
