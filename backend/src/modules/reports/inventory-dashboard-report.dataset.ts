/**
 * Ruling: active ClientEquipment aggregated for SalesDoc `/report/pivotInventory/dashboard`.
 */
import { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";

export const INVENTORY_DASHBOARD_DATASET_CAP = 5000;

export const INVENTORY_DASHBOARD_PIVOT_FIELDS = [
  { id: "inventory_type", label: "ТИП ИНВЕНТАРЯ", dataType: "string" as const },
  { id: "equipment_kind", label: "ВИД", dataType: "string" as const },
  { id: "agent_name", label: "АГЕНТ", dataType: "string" as const },
  { id: "region", label: "ЗОНА", dataType: "string" as const },
  { id: "district", label: "ОБЛАСТЬ", dataType: "string" as const },
  { id: "city", label: "ГОРОД", dataType: "string" as const },
  { id: "equipment_count", label: "ИНВЕНТАРЬ", dataType: "number" as const },
  { id: "client_count", label: "КЛИЕНТОВ", dataType: "number" as const }
];

export type InventoryDashboardAggRow = {
  inventory_type: string;
  equipment_kind: string;
  agent_name: string;
  region: string;
  district: string;
  city: string;
  equipment_count: number;
  client_count: number;
};

export type InventoryDashboardFilters = {
  agent_id?: number;
  inventory_type?: string;
  status: "active" | "removed" | "all";
  search?: string;
};

export function mapInventoryDashboardAggRow(r: InventoryDashboardAggRow): Record<string, unknown> {
  return {
    inventory_type: r.inventory_type ?? "",
    equipment_kind: r.equipment_kind ?? "",
    agent_name: r.agent_name ?? "",
    region: r.region ?? "",
    district: r.district ?? "",
    city: r.city ?? "",
    equipment_count: Number(r.equipment_count) || 0,
    client_count: Number(r.client_count) || 0
  };
}

export async function getInventoryDashboardDataset(tenantId: number, f: InventoryDashboardFilters) {
  const parts: Prisma.Sql[] = [
    Prisma.sql`e.tenant_id = ${tenantId}`,
    Prisma.sql`c.merged_into_client_id IS NULL`
  ];
  if (f.status === "active") parts.push(Prisma.sql`e.removed_at IS NULL`);
  if (f.status === "removed") parts.push(Prisma.sql`e.removed_at IS NOT NULL`);
  if (f.agent_id != null) parts.push(Prisma.sql`c.agent_id = ${f.agent_id}`);
  if (f.inventory_type?.trim()) {
    const pat = `%${f.inventory_type.trim().replace(/%/g, "\\%").replace(/_/g, "\\_")}%`;
    parts.push(Prisma.sql`e.inventory_type ILIKE ${pat}`);
  }
  if (f.search?.trim()) {
    const pat = `%${f.search.trim().replace(/%/g, "\\%").replace(/_/g, "\\_")}%`;
    parts.push(
      Prisma.sql`(
        e.inventory_type ILIKE ${pat}
        OR COALESCE(e.equipment_kind, '') ILIKE ${pat}
        OR COALESCE(ag.name, '') ILIKE ${pat}
        OR COALESCE(c.city, '') ILIKE ${pat}
      )`
    );
  }
  const whereSql = Prisma.join(parts, " AND ");
  const limit = INVENTORY_DASHBOARD_DATASET_CAP + 1;

  const rows = await prisma.$queryRaw<InventoryDashboardAggRow[]>`
    SELECT
      e.inventory_type AS inventory_type,
      COALESCE(e.equipment_kind, '') AS equipment_kind,
      COALESCE(ag.name, '') AS agent_name,
      COALESCE(c.zone, '') AS region,
      COALESCE(c.region, '') AS district,
      COALESCE(c.city, '') AS city,
      COUNT(*)::int AS equipment_count,
      COUNT(DISTINCT e.client_id)::int AS client_count
    FROM client_equipment e
    INNER JOIN clients c ON c.id = e.client_id AND c.tenant_id = e.tenant_id
    LEFT JOIN users ag ON ag.id = c.agent_id AND ag.tenant_id = e.tenant_id
    WHERE ${whereSql}
    GROUP BY
      e.inventory_type,
      COALESCE(e.equipment_kind, ''),
      COALESCE(ag.name, ''),
      COALESCE(c.zone, ''),
      COALESCE(c.region, ''),
      COALESCE(c.city, '')
    ORDER BY equipment_count DESC, inventory_type ASC
    LIMIT ${limit}
  `;

  const truncated = rows.length > INVENTORY_DASHBOARD_DATASET_CAP;
  const sliced = truncated ? rows.slice(0, INVENTORY_DASHBOARD_DATASET_CAP) : rows;
  return {
    fields: INVENTORY_DASHBOARD_PIVOT_FIELDS,
    rows: sliced.map(mapInventoryDashboardAggRow),
    total: sliced.length,
    truncated
  };
}

export async function getInventoryDashboardFilterOptions(tenantId: number) {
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
