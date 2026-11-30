/**
 * Ruling: client equipment rows (GET /equipment list grain).
 */
import { prisma } from "../../config/database";
import {
  listTenantEquipmentPaged,
  type EquipmentListRow,
  type ListEquipmentQuery
} from "../clients/client-assets.service";

export const EQUIPMENT_PIVOT_DATASET_CAP = 5000;

export const EQUIPMENT_PIVOT_FIELDS = [
  { id: "id", label: "ИД", dataType: "number" as const },
  { id: "inventory_type", label: "ТИП ИНВЕНТАРЯ", dataType: "string" as const },
  { id: "equipment_kind", label: "ВИД", dataType: "string" as const },
  { id: "client_name", label: "КЛИЕНТ", dataType: "string" as const },
  { id: "agent_name", label: "АГЕНТ", dataType: "string" as const },
  { id: "client_phone", label: "ТЕЛЕФОН", dataType: "string" as const },
  { id: "client_address", label: "АДРЕС", dataType: "string" as const },
  { id: "region", label: "ЗОНА", dataType: "string" as const },
  { id: "district", label: "ОБЛАСТЬ", dataType: "string" as const },
  { id: "city", label: "ГОРОД", dataType: "string" as const },
  { id: "assigned_at", label: "ДАТА ПРИКРЕПЛЕНИЯ", dataType: "date" as const },
  { id: "removed_at", label: "ДАТА СНЯТИЯ", dataType: "date" as const },
  { id: "serial_number", label: "СЕРИЙНЫЙ НОМЕР", dataType: "string" as const },
  { id: "inventory_number", label: "ИНВ. НОМЕР", dataType: "string" as const },
  { id: "note", label: "КОММЕНТАРИЙ", dataType: "string" as const },
  { id: "status", label: "СТАТУС", dataType: "string" as const }
];

function rowToRecord(r: EquipmentListRow, status: string): Record<string, unknown> {
  return {
    id: r.id,
    inventory_type: r.inventory_type,
    equipment_kind: r.equipment_kind ?? "",
    client_name: r.client_name,
    agent_name: r.agent_name ?? "",
    client_phone: r.client_phone ?? "",
    client_address: r.client_address ?? "",
    region: r.region ?? "",
    district: r.district ?? "",
    city: r.city ?? "",
    assigned_at: r.assigned_at,
    removed_at: r.removed_at ?? "",
    serial_number: r.serial_number ?? "",
    inventory_number: r.inventory_number ?? "",
    note: r.note ?? "",
    status
  };
}

export type EquipmentPivotListQuery = Omit<ListEquipmentQuery, "page" | "limit">;

export async function getEquipmentPivotDataset(tenantId: number, q: EquipmentPivotListQuery) {
  const listQ: ListEquipmentQuery = {
    ...q,
    page: 1,
    limit: EQUIPMENT_PIVOT_DATASET_CAP,
    status: q.status ?? "active"
  };
  const result = await listTenantEquipmentPaged(tenantId, listQ);
  const statusLabel =
    listQ.status === "removed" ? "Снято" : listQ.status === "all" ? "—" : "Активно";
  const truncated = result.total > result.data.length;
  return {
    fields: EQUIPMENT_PIVOT_FIELDS,
    rows: result.data.map((r) => rowToRecord(r, r.removed_at ? "Снято" : statusLabel)),
    total: result.total,
    truncated
  };
}

export async function getEquipmentPivotFilterOptions(tenantId: number) {
  const agents = await prisma.user.findMany({
    where: { tenant_id: tenantId, role: "agent", is_active: true },
    orderBy: { name: "asc" },
    take: 800,
    select: { id: true, name: true }
  });
  return {
    statuses: [
      { value: "active", label: "Активные" },
      { value: "removed", label: "Снятые" },
      { value: "all", label: "Все" }
    ],
    agents: agents.map((a) => ({ value: String(a.id), label: a.name }))
  };
}