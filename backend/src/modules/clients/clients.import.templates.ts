import { existsSync, readFileSync } from "fs";
import { join } from "path";
import ExcelJS from "exceljs";
import { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import { parseVisitWeekdaysJson } from "./clients.types";
import { formatVisitWeekdaysRuAbbrev } from "./clients.visit-weekdays";
import { CONTACT_SLOTS } from "./clients.helpers";
import { buildClientListWhereInput, clientListOrderBy } from "./clients.list";
import type { ListClientsQuery } from "./clients.types";
import { getClientReferences } from "./clients.references";
import { tradeDirectionDisplayFromRef } from "../sales-directions/trade-direction-display.pure";

const CLIENT_IMPORT_TEMPLATE_FILE = join(__dirname, "../../../assets/client-import-template.xlsx");

/** Lalaku «Скачать шаблон» (yangi mijoz) — asset bo‘lmasa shu sarlavhalar yoziladi. */
export function lalakuNewClientTemplateHeaders(): string[] {
  const agentCols: string[] = [];
  for (let i = 1; i <= CONTACT_SLOTS; i++) {
    agentCols.push(`Агент ${i}`, `Агент ${i} день`, `Экспедитор ${i}`);
  }
  return [
    /** Ixtiyoriy: raqam = clients.id; matn (ks_1652…) = client_code */
    "ИД",
    "Наименование",
    "Юридическое название",
    "Адрес",
    "Телефон",
    "Контактное лицо",
    "Ориентир",
    "ИНН",
    "ПИНФЛ",
    "Торговый канал (код)",
    "Категория клиента (код)",
    "Тип клиента (код)",
    "Формат (код)",
    "Город (код)",
    "Широта",
    "Долгота",
    ...agentCols
  ];
}

/** «Обновление клиентов с Excel» — asosiy mijoz ustunlari (3-qatorli shablon, 3-qator). */
export function lalakuClientUpdateBaseFieldHeaders(): string[] {
  return [
    "ИД",
    "Наименование",
    "Юридическое название",
    "Контактное лицо",
    "Адрес",
    "Телефон",
    "Ориентир",
    "ИНН",
    "ПИНФЛ",
    "Торговый канал",
    "Торговый канал (код)",
    "Категория клиента",
    "Категория клиента (код)",
    "Тип клиента",
    "Тип клиента (код)",
    "Формат",
    "Формат (код)",
    "Город",
    "Город (код)",
    "Широта",
    "Долгота",
    "Код",
    "Активный"
  ];
}

/** Flat sarlavha (test / eski 1-qator format). */
export function lalakuClientUpdateTemplateHeaders(): string[] {
  const agentCols: string[] = [];
  for (let i = 1; i <= CONTACT_SLOTS; i++) {
    agentCols.push(`Агент ${i}`, `Агент ${i} день`, `Экспедитор ${i}`);
  }
  return [...lalakuClientUpdateBaseFieldHeaders(), ...agentCols];
}

export async function buildClientImportTemplateBuffer(): Promise<Buffer> {
  if (existsSync(CLIENT_IMPORT_TEMPLATE_FILE)) {
    return readFileSync(CLIENT_IMPORT_TEMPLATE_FILE);
  }
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("KPI", {
    views: [{ state: "frozen", ySplit: 1 }]
  });
  const headers = lalakuNewClientTemplateHeaders();
  ws.addRow(headers);
  const r1 = ws.getRow(1);
  r1.font = { bold: true };
  r1.eachCell((c) => {
    c.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFE8F4F8" }
    };
  });
  const example: string[] = headers.map((h) => {
    if (h === "ИД") return "";
    if (h === "Наименование") return "Магазин (пример)";
    if (h === "Телефон") return "+998901112233";
    if (h === "Город (код)") return "ANDIJON SHAXAR";
    if (h.startsWith("Агент ") && !h.includes("день") && !h.startsWith("Агент 1")) return "---";
    if (h.includes("день")) return "Пн, Ср";
    if (h.startsWith("Экспедитор")) return "---";
    return "---";
  });
  ws.addRow(example);
  ws.columns = headers.map(() => ({ width: 16 }));
  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}

function formatVisitWeekdaysForExport(days: number[]): string {
  return formatVisitWeekdaysRuAbbrev(parseVisitWeekdaysJson(days));
}

type ClientUpdateTemplateFilterQuery = Omit<ListClientsQuery, "page" | "limit">;

function labelFromOpts(
  opts: { value: string; label: string }[],
  stored: string | null | undefined,
  hints?: Record<string, { city_label?: string | null }>
): string {
  const code = (stored ?? "").trim();
  if (!code) return "";
  const hit = opts.find((o) => o.value === code || o.label === code);
  if (hit?.label?.trim() && hit.label.trim() !== code) return hit.label.trim();
  const hintLabel = hints?.[code]?.city_label?.trim();
  if (hintLabel && hintLabel !== code) return hintLabel;
  if (hints) {
    const key = Object.keys(hints).find((k) => k.toLowerCase() === code.toLowerCase());
    const hl = key ? hints[key]?.city_label?.trim() : "";
    if (hl && hl !== code) return hl;
  }
  if (hit?.label?.trim()) return hit.label.trim();
  return code;
}

/** SD / Lalaku uslubi: tepadagi 3 qator — to‘q ko‘k fon, oq shrift. */
export const UPDATE_TEMPLATE_HEADER_FILL_ARGB = "FF1F4E79";
export const UPDATE_TEMPLATE_HEADER_FONT_ARGB = "FFFFFFFF";
/** Telegram SD faylidagi 1-qator o‘ng blok sarlavhasi. */
export const UPDATE_TEMPLATE_TEAM_SECTION_TITLE = "Команда (направление торговли)";

function paintHeaderBand(ws: ExcelJS.Worksheet, rowNumber: number, totalCols: number) {
  const row = ws.getRow(rowNumber);
  row.height = 22;
  for (let col = 1; col <= totalCols; col++) {
    const c = row.getCell(col);
    c.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: UPDATE_TEMPLATE_HEADER_FILL_ARGB }
    };
    c.font = { bold: true, color: { argb: UPDATE_TEMPLATE_HEADER_FONT_ARGB } };
    c.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
  }
}

/** 3-qatorli SD sarlavha + merge; qaytadi: jami ustun soni. */
export function writeClientUpdateThreeRowHeaders(
  ws: ExcelJS.Worksheet,
  opts?: { slotCount?: number; directionLabels?: string[] }
): number {
  const slotCount = opts?.slotCount ?? CONTACT_SLOTS;
  const baseHeaders = lalakuClientUpdateBaseFieldHeaders();
  const baseColCount = baseHeaders.length;
  const totalCols = baseColCount + slotCount * 3;

  const row1: Array<string | null> = Array.from({ length: totalCols }, () => null);
  row1[0] = "Клиент";
  row1[baseColCount] = UPDATE_TEMPLATE_TEAM_SECTION_TITLE;
  ws.addRow(row1);
  ws.mergeCells(1, 1, 1, baseColCount);
  ws.mergeCells(1, baseColCount + 1, 1, totalCols);

  const row2: Array<string | null> = Array.from({ length: totalCols }, () => null);
  row2[0] = "Основные данные";
  for (let slot = 0; slot < slotCount; slot++) {
    const label = (opts?.directionLabels?.[slot] ?? "").trim();
    if (label) row2[baseColCount + slot * 3] = label;
  }
  ws.addRow(row2);
  ws.mergeCells(2, 1, 2, baseColCount);
  for (let slot = 0; slot < slotCount; slot++) {
    const start = baseColCount + slot * 3 + 1;
    ws.mergeCells(2, start, 2, start + 2);
  }

  const row3: string[] = [...baseHeaders];
  for (let i = 0; i < slotCount; i++) {
    row3.push("Агент", "Агент день", "Экспедитор");
  }
  ws.addRow(row3);

  paintHeaderBand(ws, 1, totalCols);
  paintHeaderBand(ws, 2, totalCols);
  paintHeaderBand(ws, 3, totalCols);
  ws.columns = Array.from({ length: totalCols }, () => ({ width: 14 }));
  return totalCols;
}

/**
 * Faqat 3-qatorli sarlavha + freeze (DB siz) — test va shablon skeleti.
 * `directionLabels[i]` → slot i+1 (3 ustun merge).
 */
export async function buildClientUpdateTemplateHeaderWorkbookBuffer(opts?: {
  slotCount?: number;
  directionLabels?: string[];
}): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("KPI", {
    views: [{ state: "frozen", ySplit: 3 }]
  });
  writeClientUpdateThreeRowHeaders(ws, opts);
  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}

function dominantDirectionLabelForSlot(
  clients: Array<{
    agent_assignments: Array<{
      slot: number;
      agent: {
        trade_direction: string | null;
        trade_direction_row: { code: string | null; name: string } | null;
      } | null;
    }>;
  }>,
  slot: number
): string {
  const counts = new Map<string, number>();
  for (const c of clients) {
    const item = c.agent_assignments.find((a) => a.slot === slot);
    const label = tradeDirectionDisplayFromRef(
      item?.agent?.trade_direction_row,
      item?.agent?.trade_direction ?? null
    );
    if (!label) continue;
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  let best = "";
  let bestN = 0;
  for (const [k, n] of counts) {
    if (n > bestN) {
      best = k;
      bestN = n;
    }
  }
  return best;
}

export async function buildClientUpdateImportTemplateBuffer(
  tenantId: number,
  q: ClientUpdateTemplateFilterQuery
): Promise<Buffer> {
  const totalCols = lalakuClientUpdateBaseFieldHeaders().length + CONTACT_SLOTS * 3;

  const refs = await getClientReferences(tenantId);
  const where = await buildClientListWhereInput(tenantId, { page: 1, limit: 1, ...q });
  const sortField = q.sort ?? "name";
  const ord: Prisma.SortOrder = q.order === "desc" ? "desc" : "asc";
  const orderBy = clientListOrderBy(sortField, ord);
  const clients =
    where == null
      ? []
      : await prisma.client.findMany({
          where,
          orderBy,
          select: {
            id: true,
            name: true,
            legal_name: true,
            responsible_person: true,
            address: true,
            phone: true,
            landmark: true,
            inn: true,
            client_pinfl: true,
            sales_channel: true,
            category: true,
            client_type_code: true,
            client_format: true,
            city: true,
            latitude: true,
            longitude: true,
            client_code: true,
            is_active: true,
            agent_assignments: {
              orderBy: { slot: "asc" },
              select: {
                slot: true,
                expeditor_phone: true,
                visit_weekdays: true,
                agent: {
                  select: {
                    name: true,
                    code: true,
                    trade_direction: true,
                    trade_direction_row: { select: { name: true, code: true } }
                  }
                },
                expeditor_user: { select: { name: true } }
              }
            }
          }
        });

  const directionLabels = Array.from({ length: CONTACT_SLOTS }, (_, i) =>
    dominantDirectionLabelForSlot(clients, i + 1)
  );
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("KPI", {
    views: [{ state: "frozen", ySplit: 3 }]
  });
  writeClientUpdateThreeRowHeaders(ws, { directionLabels });

  for (const c of clients) {
    const bySlot = new Map(c.agent_assignments.map((a) => [a.slot, a]));
    const row: Array<string | number> = [
      c.id,
      c.name,
      c.legal_name ?? "",
      c.responsible_person ?? "",
      c.address ?? "",
      c.phone ?? "",
      c.landmark ?? "",
      c.inn ?? "",
      c.client_pinfl ?? "",
      labelFromOpts(refs.sales_channel_options, c.sales_channel),
      c.sales_channel ?? "",
      labelFromOpts(refs.category_options, c.category),
      c.category ?? "",
      labelFromOpts(refs.client_type_options, c.client_type_code),
      c.client_type_code ?? "",
      labelFromOpts(refs.client_format_options, c.client_format),
      c.client_format ?? "",
      labelFromOpts(refs.city_options, c.city, refs.city_territory_hints),
      c.city ?? "",
      c.latitude?.toString() ?? "",
      c.longitude?.toString() ?? "",
      c.client_code ?? "",
      c.is_active ? "да" : "нет"
    ];
    for (let slot = 1; slot <= CONTACT_SLOTS; slot++) {
      const item = bySlot.get(slot);
      row.push(item?.agent?.code?.trim() || item?.agent?.name?.trim() || "");
      row.push(formatVisitWeekdaysForExport(parseVisitWeekdaysJson(item?.visit_weekdays)));
      row.push(item?.expeditor_user?.name?.trim() || item?.expeditor_phone?.trim() || "");
    }
    ws.addRow(row);
  }

  // ExcelJS load can drop column widths — qayta qo‘yamiz
  ws.columns = Array.from({ length: totalCols }, () => ({ width: 14 }));
  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}
