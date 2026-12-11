/**
 * «По тарам» — active/removed client_equipment matched to spravochnik Тара
 * (equipment_tare_entries) or inventory_type/kind containing «тар».
 */
import { Prisma } from "@prisma/client";
import * as XLSX from "xlsx";
import { prisma } from "../../config/database";
import { sheetFromAoa } from "../../lib/excel-aoa";
import {
  filterTareEquipmentRows,
  parseTareReportQuery,
  tareCatalogNamesFromRefs,
  type TareReportFilters
} from "./tare-report.pure";

export type { TareReportFilters };
export { parseTareReportQuery } from "./tare-report.pure";

export type TareReportRow = {
  row_number: number;
  client_name: string;
  agent_name: string;
  inventory_type: string;
  equipment_kind: string;
  serial_number: string;
  inventory_number: string;
  assigned_at: string;
  removed_at: string;
  status: string;
  region: string;
  city: string;
  note: string;
};

function refsFromTenantSettings(settings: unknown): Record<string, unknown> {
  if (settings && typeof settings === "object" && !Array.isArray(settings)) {
    const refs = (settings as Record<string, unknown>).references;
    if (refs && typeof refs === "object" && !Array.isArray(refs)) {
      return refs as Record<string, unknown>;
    }
  }
  return {};
}

async function loadTareCatalog(tenantId: number): Promise<string[]> {
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { settings: true }
  });
  return tareCatalogNamesFromRefs(refsFromTenantSettings(tenant?.settings));
}

export async function getTareReportFilterOptions(tenantId: number) {
  const catalog = await loadTareCatalog(tenantId);
  const agents = await prisma.user.findMany({
    where: { tenant_id: tenantId, role: "agent", is_active: true },
    orderBy: { name: "asc" },
    take: 800,
    select: { id: true, name: true }
  });
  const tareTypes =
    catalog.length > 0
      ? catalog.map((name) => ({ id: name, label: name }))
      : (
          await prisma.$queryRaw<Array<{ v: string }>>`
            SELECT DISTINCT ce.inventory_type AS v
            FROM client_equipment ce
            WHERE ce.tenant_id = ${tenantId}
              AND ce.inventory_type ILIKE ${"%тар%"}
            ORDER BY ce.inventory_type
            LIMIT 200
          `
        ).map((r) => ({ id: r.v, label: r.v }));

  return {
    statuses: [
      { id: "active", label: "Активные" },
      { id: "removed", label: "Снятые" },
      { id: "all", label: "Все" }
    ],
    agents: agents.map((a) => ({ id: String(a.id), label: a.name })),
    tare_types: tareTypes
  };
}

async function loadCandidateEquipment(tenantId: number, f: TareReportFilters) {
  const parts: Prisma.ClientEquipmentWhereInput[] = [];
  if (f.status === "active") parts.push({ removed_at: null });
  else if (f.status === "removed") parts.push({ removed_at: { not: null } });
  if (f.agent_id) parts.push({ client: { agent_id: f.agent_id } });
  if (f.search?.trim()) {
    const term = f.search.trim();
    parts.push({
      OR: [
        { inventory_type: { contains: term, mode: "insensitive" } },
        { equipment_kind: { contains: term, mode: "insensitive" } },
        { serial_number: { contains: term, mode: "insensitive" } },
        { inventory_number: { contains: term, mode: "insensitive" } },
        { client: { name: { contains: term, mode: "insensitive" } } }
      ]
    });
  }

  return prisma.clientEquipment.findMany({
    where: { tenant_id: tenantId, ...(parts.length ? { AND: parts } : {}) },
    include: {
      client: {
        select: {
          name: true,
          zone: true,
          city: true,
          agent: { select: { name: true } }
        }
      }
    },
    orderBy: [{ assigned_at: "desc" }, { id: "desc" }],
    take: 5000
  });
}

function mapRow(
  r: Awaited<ReturnType<typeof loadCandidateEquipment>>[number],
  row_number: number
): TareReportRow {
  return {
    row_number,
    client_name: r.client.name,
    agent_name: r.client.agent?.name ?? "",
    inventory_type: r.inventory_type,
    equipment_kind: r.equipment_kind ?? "",
    serial_number: r.serial_number ?? "",
    inventory_number: r.inventory_number ?? "",
    assigned_at: r.assigned_at.toISOString(),
    removed_at: r.removed_at?.toISOString() ?? "",
    status: r.removed_at ? "Снято" : "Активно",
    region: r.client.zone ?? "",
    city: r.client.city ?? "",
    note: r.note ?? ""
  };
}

export async function getTareReport(tenantId: number, f: TareReportFilters) {
  const catalog = await loadTareCatalog(tenantId);
  const candidates = await loadCandidateEquipment(tenantId, f);
  const matched = filterTareEquipmentRows(candidates, catalog, f.tare_type);
  const total = matched.length;
  const offset = (f.page - 1) * f.limit;
  const pageRows = matched.slice(offset, offset + f.limit);
  const rows = pageRows.map((r, i) => mapRow(r, offset + i + 1));
  return {
    rows,
    totals: { unit_count: total, client_count: new Set(matched.map((m) => m.client_id)).size },
    page: f.page,
    limit: f.limit,
    total
  };
}

export async function exportTareReportXlsx(
  tenantId: number,
  rawQ: Record<string, string | undefined>
): Promise<{ buffer: Buffer; total: number; truncated: boolean }> {
  const cap = Math.min(10000, Math.max(1, Number.parseInt(rawQ.export_limit ?? "5000", 10) || 5000));
  const f = parseTareReportQuery({ ...rawQ, page: "1", limit: String(cap) });
  const report = await getTareReport(tenantId, f);
  const truncated = report.total > cap;
  const headers = [
    "#",
    "Клиент",
    "Агент",
    "Тип тары",
    "Вид",
    "Серийный №",
    "Инв. №",
    "Дата выдачи",
    "Дата снятия",
    "Статус",
    "Зона",
    "Город",
    "Комментарий"
  ];
  const aoa = [
    headers,
    ...report.rows.map((r) => [
      r.row_number,
      r.client_name,
      r.agent_name,
      r.inventory_type,
      r.equipment_kind,
      r.serial_number,
      r.inventory_number,
      r.assigned_at.slice(0, 16).replace("T", " "),
      r.removed_at ? r.removed_at.slice(0, 16).replace("T", " ") : "",
      r.status,
      r.region,
      r.city,
      r.note
    ])
  ];
  const wb = XLSX.utils.book_new();
  const ws = sheetFromAoa(aoa);
  ws["!cols"] = headers.map(() => ({ wch: 14 }));
  XLSX.utils.book_append_sheet(wb, ws, "По тарам");
  const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
  return { buffer, total: report.total, truncated };
}
