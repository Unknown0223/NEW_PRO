import { normalizeWorkSlotTerritoryLists } from "@/lib/territory-client-filters";
import type { TerritoryNode } from "@/lib/territory-tree";
import type { WorkSlotListItem } from "@/lib/work-slots-types";
import { parseUserTerritoryParts } from "@/components/work-slots/work-slots-utils";
import type { WorkSlotsLocationValues } from "@/components/work-slots/work-slots-location-fields";

function pushTerritoryTokens(list: string[], raw: string | null | undefined) {
  const text = raw?.trim();
  if (!text) return;
  for (const part of text.split(/\s*,\s*/)) {
    const token = part.trim();
    if (token && !list.includes(token)) list.push(token);
  }
}

/** Joy tahriri: API qatoridan zona/oblast/shahar ro‘yxatlari. */
export function workSlotLocationFromSlot(
  d: WorkSlotListItem,
  territoryNodes?: TerritoryNode[]
): WorkSlotsLocationValues {
  const warehouseIds = d.active_warehouse_ids?.length
    ? d.active_warehouse_ids
    : d.active_warehouse_id != null
      ? [d.active_warehouse_id]
      : [];
  const cashDeskIds = d.active_cash_desk_ids?.length
    ? d.active_cash_desk_ids
    : d.active_cash_desk_id != null
      ? [d.active_cash_desk_id]
      : [];
  const territories = d.active_territories?.length
    ? d.active_territories
    : d.active_user_territory
      ? [d.active_user_territory]
      : [];
  const zoneList: string[] = [];
  const oblastList: string[] = [];
  const cityList: string[] = [];
  for (const t of territories) {
    const p = parseUserTerritoryParts(t);
    pushTerritoryTokens(zoneList, p.zone);
    pushTerritoryTokens(oblastList, p.oblast);
    pushTerritoryTokens(cityList, p.city);
  }
  // `active_territory_*` ko‘p qiymatni vergul bilan yig‘adi (ekran uchun).
  // Yig‘indi satrni bitta token qilib qo‘shmaymiz: 128 belgidan uzun bo‘lsa
  // PATCH zona/shahar nomini rad etadi. Vergul bo‘yicha bo‘lib, dublikatni tashlaymiz.
  pushTerritoryTokens(zoneList, d.active_territory_zone);
  pushTerritoryTokens(oblastList, d.active_territory_oblast);
  pushTerritoryTokens(cityList, d.active_territory_city);

  const normalized = normalizeWorkSlotTerritoryLists(
    { zones: zoneList, regions: oblastList, cities: cityList },
    territoryNodes
  );

  return {
    territoryZone: normalized.zones[0] ?? "",
    territoryOblast: normalized.regions[0] ?? "",
    territoryCity: normalized.cities[0] ?? "",
    territoryZoneList: normalized.zones,
    territoryOblastList: normalized.regions,
    territoryCityList: normalized.cities,
    warehouseId: warehouseIds[0] ?? null,
    warehouseIds,
    returnWarehouseId: d.return_warehouse_id ?? null,
    cashDeskId: cashDeskIds[0] ?? null,
    cashDeskIds
  };
}
