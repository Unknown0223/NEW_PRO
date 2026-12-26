/** Pure helpers for «По тарам» — client_equipment × spravochnik Тара. */

export type TareReportFilters = {
  status: "active" | "removed" | "all";
  agent_id?: number;
  tare_type?: string;
  search?: string;
  page: number;
  limit: number;
};

export function parseTareReportQuery(q: Record<string, string | undefined>): TareReportFilters {
  const page = Math.max(1, Number.parseInt(q.page ?? "1", 10) || 1);
  const limit = Math.min(200, Math.max(1, Number.parseInt(q.limit ?? "50", 10) || 50));
  const statusRaw = (q.status ?? "active").trim().toLowerCase();
  const status: TareReportFilters["status"] =
    statusRaw === "removed" || statusRaw === "all" ? statusRaw : "active";
  const agentRaw = q.agent_id?.trim();
  const agent_id =
    agentRaw && Number.isFinite(Number.parseInt(agentRaw, 10))
      ? Number.parseInt(agentRaw, 10)
      : undefined;
  return {
    status,
    agent_id,
    tare_type: q.tare_type?.trim() || undefined,
    search: q.search?.trim() || undefined,
    page,
    limit
  };
}

/** Extract active names from tenant `equipment_tare_entries` JSON. */
export function tareCatalogNamesFromRefs(refs: Record<string, unknown> | null | undefined): string[] {
  const raw = refs?.equipment_tare_entries;
  if (!Array.isArray(raw)) return [];
  const names: string[] = [];
  for (const item of raw) {
    if (item == null || typeof item !== "object" || Array.isArray(item)) continue;
    const row = item as Record<string, unknown>;
    const active = typeof row.active === "boolean" ? row.active : true;
    if (!active) continue;
    const name = typeof row.name === "string" ? row.name.trim() : "";
    if (name) names.push(name);
  }
  return names;
}

/**
 * Row matches tare report when:
 * - catalog names present: inventory_type or equipment_kind equals/contains a catalog name
 * - catalog empty: inventory_type/equipment_kind contains «тар» (Тара / тарный)
 */
export function isTareEquipmentRow(
  inventoryType: string,
  equipmentKind: string | null | undefined,
  catalogNames: string[]
): boolean {
  const type = inventoryType.trim().toLowerCase();
  const kind = (equipmentKind ?? "").trim().toLowerCase();
  const catalog = catalogNames.map((n) => n.trim().toLowerCase()).filter(Boolean);
  if (catalog.length > 0) {
    return catalog.some((n) => type === n || kind === n || type.includes(n) || kind.includes(n));
  }
  return type.includes("тар") || kind.includes("тар");
}

export function filterTareEquipmentRows<
  T extends { inventory_type: string; equipment_kind?: string | null }
>(rows: T[], catalogNames: string[], tareTypeFilter?: string): T[] {
  const typeFilter = tareTypeFilter?.trim().toLowerCase() ?? "";
  return rows.filter((r) => {
    if (!isTareEquipmentRow(r.inventory_type, r.equipment_kind, catalogNames)) return false;
    if (!typeFilter) return true;
    const type = r.inventory_type.trim().toLowerCase();
    const kind = (r.equipment_kind ?? "").trim().toLowerCase();
    return type === typeFilter || kind === typeFilter || type.includes(typeFilter);
  });
}
