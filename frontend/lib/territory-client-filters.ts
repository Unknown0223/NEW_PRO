import type { ClientBalanceTerritoryOptions } from "@/lib/client-balances-types";
import {
  cityStoredCodeToDisplayLabel,
  pickCityTerritoryHint,
  type CityTerritoryHint
} from "@/lib/city-territory-hint";
import {
  dedupeRefSelectOptionsByTerritoryDisplayName,
  mergeRefSelectOptions,
  type RefSelectOption
} from "@/lib/ref-select-options";
import { collectActiveNamesAtDepth, type TerritoryNode } from "@/lib/territory-tree";
import { cityFilterDisplayLabel, cityFilterMatchKeys } from "@/lib/city-filter-picker";
import { looksLikeTerritoryStoredCode } from "@/lib/city-territory-hint";
import { normKeyTerritoryMatch } from "@shared/territory-lalaku-seed";

/** Mijoz kartochkasi / to‘lov filtri: maydonlar (махалля filtri olib tashlangan). */
export type ClientTerritoryFilterField = "zone" | "region" | "city" | "district";

const FIELD_ORDER: ClientTerritoryFilterField[] = ["zone", "region", "city", "district"];

/** Hudud daraxtida qatlam (ildiz = 0) — `zone` bo‘sh bo‘lsa ham tanlov to‘ldiriladi. */
const TREE_DEPTH: Record<ClientTerritoryFilterField, number> = {
  zone: 0,
  region: 1,
  city: 2,
  district: 3
};

export type TerritoryFilterLevelSpec = {
  field: ClientTerritoryFilterField;
  label: string;
  visIndex: 1 | 2 | 3 | 4 | 5;
};

/** GET /clients/references dan kerakli qismlar */
export type ClientRefsTerritoryBundle = {
  regions?: string[];
  cities?: string[];
  districts?: string[];
  zones?: string[];
  region_options?: { value: string; label: string }[];
  city_options?: { value: string; label: string }[];
};

function mergeDistinct(base: string[] | undefined, ...extras: string[][]): string[] {
  const s = new Set<string>();
  for (const x of base ?? []) {
    const t = String(x).trim();
    if (t) s.add(t);
  }
  for (const arr of extras) {
    for (const x of arr) {
      const t = String(x).trim();
      if (t) s.add(t);
    }
  }
  return [...s];
}

function treeNamesAtField(nodes: TerritoryNode[] | undefined, field: ClientTerritoryFilterField): string[] {
  const d = TREE_DEPTH[field];
  return collectActiveNamesAtDepth(nodes ?? [], d);
}

function liveDistinct(field: ClientTerritoryFilterField, live: ClientBalanceTerritoryOptions | undefined): string[] {
  if (!live) return [];
  switch (field) {
    case "zone":
      return live.zones ?? [];
    case "region":
      return live.regions ?? [];
    case "city":
      return live.cities ?? [];
    case "district":
      return live.districts ?? [];
    default:
      return [];
  }
}

/**
 * `references.territory_levels` bo‘yicha sarlavha va maydon.
 * Sozlama bo‘lmasa — Зона / Область / Город (`zone` → `region` → `city`).
 */
export function buildClientTerritoryFilterLevels(
  territoryLevelNames: string[] | undefined | null
): TerritoryFilterLevelSpec[] {
  const raw = (territoryLevelNames ?? []).map((s) => String(s).trim()).filter(Boolean);
  /** Sozlama bo‘lmasa: daraxt chuqurligi bilan bir xil — Зона → Область → Город (`FIELD_ORDER`). */
  if (raw.length === 0) {
    return [
      { field: "zone", label: "Зона", visIndex: 1 },
      { field: "region", label: "Область", visIndex: 2 },
      { field: "city", label: "Город", visIndex: 3 }
    ];
  }
  /** Махалля filtri yo‘q — tenantda 5 ta nom bo‘lsa ham faqat 4 daraja (zona…tuman). */
  const n = Math.min(raw.length, FIELD_ORDER.length);
  return FIELD_ORDER.slice(0, n).map((field, i) => ({
    field,
    label: raw[i] || `Уровень ${i + 1}`,
    visIndex: (i + 1) as 1 | 2 | 3 | 4 | 5
  }));
}

/**
 * To‘lovlar filtri: kod o‘rniga `city_options` / `region_options` yorliqlari + daraxt + mijozlar distinct.
 */
export function buildPaymentTerritorySelectOptions(
  field: ClientTerritoryFilterField,
  refs: ClientRefsTerritoryBundle | undefined,
  live: ClientBalanceTerritoryOptions | undefined,
  territoryNodes: TerritoryNode[] | undefined,
  currentValue: string
): RefSelectOption[] {
  const tree = treeNamesAtField(territoryNodes, field);
  const liveVals = liveDistinct(field, live);

  let opts: RefSelectOption[];
  switch (field) {
    case "region": {
      const fallback = mergeDistinct(refs?.regions, tree, liveVals);
      opts = mergeRefSelectOptions(currentValue, refs?.region_options, fallback);
      return dedupeRefSelectOptionsByTerritoryDisplayName(opts);
    }
    case "city": {
      const fallback = mergeDistinct(refs?.cities, tree, liveVals);
      opts = mergeRefSelectOptions(currentValue, refs?.city_options, fallback);
      return dedupeRefSelectOptionsByTerritoryDisplayName(opts);
    }
    case "district": {
      const fallback = mergeDistinct(refs?.districts, tree, liveVals);
      opts = mergeRefSelectOptions(currentValue, undefined, fallback);
      return dedupeRefSelectOptionsByTerritoryDisplayName(opts);
    }
    case "zone": {
      const fallback = mergeDistinct(refs?.zones, tree, liveVals);
      opts = mergeRefSelectOptions(currentValue, undefined, fallback);
      return dedupeRefSelectOptionsByTerritoryDisplayName(opts);
    }
    default:
      return [];
  }
}

function trimText(v: string | null | undefined): string {
  return String(v ?? "").trim();
}

function uniqSorted(values: string[]): string[] {
  const s = new Set<string>();
  for (const v of values) {
    const t = trimText(v);
    if (t) s.add(t);
  }
  return Array.from(s).sort((a, b) => a.localeCompare(b, "ru"));
}

function splitFilterCodes(raw: string): string[] {
  const t = trimText(raw);
  if (!t) return [];
  const sep = t.includes("|") ? "|" : ",";
  return uniqSorted(t.split(sep));
}

function territoryNamesEqual(a: string, b: string): boolean {
  const left = trimText(a);
  const right = trimText(b);
  if (!left || !right) return false;
  return normKeyTerritoryMatch(left) === normKeyTerritoryMatch(right);
}

function allowedNormKeys(names: string[]): Set<string> {
  const s = new Set<string>();
  for (const n of names) {
    const t = trimText(n);
    if (t) s.add(normKeyTerritoryMatch(t));
  }
  return s;
}

/** Refs/live qiymati daraxt dagi ruxsat etilgan nomlar ostidami (value yoki label orqali). */
function valueBelongsToAllowedNames(
  value: string,
  allowed: Set<string>,
  options: Array<{ value: string; label: string }> | undefined
): boolean {
  const v = trimText(value);
  if (!v || allowed.size === 0) return false;
  if (allowed.has(normKeyTerritoryMatch(v))) return true;
  for (const o of options ?? []) {
    const ov = trimText(o.value);
    const ol = trimText(o.label) || ov;
    if (!ov) continue;
    if (ov === v || territoryNamesEqual(ov, v) || territoryNamesEqual(ol, v)) {
      if (allowed.has(normKeyTerritoryMatch(ov)) || allowed.has(normKeyTerritoryMatch(ol))) {
        return true;
      }
    }
  }
  return false;
}

/** Parent tanlanganda: daraxt bolalari asosiy; refs/live faqat shu parent ostidagilar.
 * Parent yo‘q yoki daraxt umuman yo‘q bo‘lsa — to‘liq birlashma.
 */
function cascadeChildFallback(
  parentSelected: boolean,
  hasTerritoryTree: boolean,
  treeChildren: string[],
  refsValues: string[] | undefined,
  liveValues: string[] | undefined,
  options: Array<{ value: string; label: string }> | undefined
): string[] {
  if (!parentSelected || !hasTerritoryTree) {
    return uniqSorted([...(refsValues ?? []), ...(liveValues ?? []), ...treeChildren]);
  }
  const allowed = allowedNormKeys(treeChildren);
  const extras = [...(refsValues ?? []), ...(liveValues ?? [])].filter((v) =>
    valueBelongsToAllowedNames(v, allowed, options)
  );
  return uniqSorted([...treeChildren, ...extras]);
}

/** Parent tanlanganda `region_options` / `city_options` ham filtrlansin (aks holda dilution). */
function filterRefOptionsForCascade(
  parentSelected: boolean,
  hasTerritoryTree: boolean,
  options: Array<{ value: string; label: string }> | undefined,
  treeChildren: string[],
  currentValue: string
): RefSelectOption[] | undefined {
  if (!options?.length) return options as RefSelectOption[] | undefined;
  if (!parentSelected || !hasTerritoryTree) return options as RefSelectOption[] | undefined;
  const allowed = allowedNormKeys(treeChildren);
  const cur = trimText(currentValue);
  const out: RefSelectOption[] = [];
  for (const o of options) {
    const v = trimText(o.value);
    if (!v) continue;
    if (cur && v === cur) {
      out.push({ value: v, label: trimText(o.label) || v });
      continue;
    }
    if (valueBelongsToAllowedNames(v, allowed, options)) {
      out.push({ value: v, label: trimText(o.label) || v });
    }
  }
  return out;
}

function collectTreeZoneRegionCity(
  nodes: TerritoryNode[] | undefined,
  selectedZone: string,
  selectedRegion: string
): { zones: string[]; regions: string[]; cities: string[] } {
  const zones = new Set<string>();
  const regions = new Set<string>();
  const cities = new Set<string>();

  const wantZone = trimText(selectedZone);
  const wantRegion = trimText(selectedRegion);

  const walk = (list: TerritoryNode[], depth: number, path: string[]) => {
    for (const n of list) {
      if (n.active === false) continue;
      const name = trimText(n.name);
      if (!name) continue;
      const nextPath = [...path, name];
      if (depth === 0) {
        zones.add(name);
      }
      if (depth === 1) {
        const zoneName = nextPath[0] ?? "";
        if (!wantZone || territoryNamesEqual(zoneName, wantZone)) regions.add(name);
      }
      if (depth === 2) {
        const zoneName = nextPath[0] ?? "";
        const regionName = nextPath[1] ?? "";
        const zoneOk = !wantZone || territoryNamesEqual(zoneName, wantZone);
        const regionOk = !wantRegion || territoryNamesEqual(regionName, wantRegion);
        if (zoneOk && regionOk) cities.add(name);
      }
      if (n.children?.length) walk(n.children, depth + 1, nextPath);
    }
  };

  walk(nodes ?? [], 0, []);
  return {
    zones: Array.from(zones).sort((a, b) => a.localeCompare(b, "ru")),
    regions: Array.from(regions).sort((a, b) => a.localeCompare(b, "ru")),
    cities: Array.from(cities).sort((a, b) => a.localeCompare(b, "ru"))
  };
}

/**
 * Bulk: tanlangan zona/oblast bo‘yicha barcha pastki darajalar.
 * Daraxt (istalgan chuqurlik) + city hints / options (refs.zones ≠ tree ildizi bo‘lganda).
 */
export function expandTerritoryDescendants(
  nodes: TerritoryNode[] | undefined,
  selectedZones: string[],
  selectedRegions: string[],
  extras?: {
    regionOptions?: RefSelectOption[];
    cityOptions?: RefSelectOption[];
    cityHints?: Record<string, CityTerritoryHint>;
  }
): { regions: string[]; cities: string[] } {
  const zones = uniqSorted(selectedZones);
  const regionsSel = uniqSorted(selectedRegions);
  const regionOptions = extras?.regionOptions ?? [];
  const cityOptions = extras?.cityOptions ?? [];
  const cityHints = extras?.cityHints;

  if (zones.length === 0 && regionsSel.length === 0) {
    return { regions: [], cities: [] };
  }

  const regions = new Set<string>();
  const cities = new Set<string>();

  const addFromNode = (node: TerritoryNode, asRegionRoot: boolean) => {
    for (const child of node.children ?? []) {
      if (child.active === false) continue;
      const childName = trimText(child.name);
      if (!childName) continue;
      if (asRegionRoot) {
        regions.add(childName);
        for (const grand of child.children ?? []) {
          if (grand.active === false) continue;
          const gn = trimText(grand.name);
          if (gn) cities.add(gn);
        }
      } else {
        cities.add(childName);
      }
    }
  };

  // 1) Daraxt: nom bo‘yicha istalgan chuqurlikda
  if (zones.length > 0 && (nodes?.length ?? 0) > 0) {
    for (const z of zones) {
      for (const node of findTerritoryNodesByName(nodes, z)) {
        addFromNode(node, true);
      }
    }
  }
  if (regionsSel.length > 0 && (nodes?.length ?? 0) > 0) {
    if (regionsSel.length > 0) {
      // Oblast aniq tanlangan — shaharlar shu tugunlardan
      const cityFromRegions = new Set<string>();
      for (const r of regionsSel) {
        for (const node of findTerritoryNodesByName(nodes, r)) {
          for (const child of node.children ?? []) {
            if (child.active === false) continue;
            const cn = trimText(child.name);
            if (cn) cityFromRegions.add(cn);
          }
        }
      }
      if (cityFromRegions.size > 0) {
        cities.clear();
        for (const c of cityFromRegions) cities.add(c);
      }
      for (const r of regionsSel) regions.add(r);
    }
  }

  // 2) Legacy depth-based (zona = ildiz) — qo‘shimcha
  if (zones.length > 0) {
    for (const z of zones) {
      const t = collectTreeZoneRegionCity(nodes, z, "");
      for (const r of t.regions) regions.add(r);
      for (const c of t.cities) cities.add(c);
    }
  }

  // 3) Hints: zona/oblast → shaharlar (daraxt bo‘sh yoki nomlar farq qilganda)
  if (cityHints && cityOptions.length > 0) {
    for (const opt of cityOptions) {
      const hint = pickCityTerritoryHint(cityHints, opt.value);
      if (!hint) continue;
      const zoneHit =
        zones.length > 0 &&
        zones.some(
          (z) =>
            (hint.zone_stored && territoryNamesEqual(hint.zone_stored, z)) ||
            (hint.zone_label && territoryNamesEqual(hint.zone_label, z))
        );
      const regionHit =
        regionsSel.length > 0 &&
        regionsSel.some(
          (r) =>
            (hint.region_stored && territoryNamesEqual(hint.region_stored, r)) ||
            (hint.region_label && territoryNamesEqual(hint.region_label, r))
        );
      const regionFromZone =
        zones.length > 0 &&
        regionsSel.length === 0 &&
        zoneHit &&
        Boolean(hint.region_stored || hint.region_label);

      if (regionsSel.length > 0) {
        if (regionHit) cities.add(opt.value);
      } else if (zoneHit) {
        cities.add(opt.value);
        const rn = trimText(hint.region_stored || hint.region_label || "");
        if (rn) regions.add(rn);
      } else if (regionFromZone) {
        cities.add(opt.value);
      }
    }
  }

  // 4) Region options: zona nomi bilan bog‘liq oblastlar (masalan Andijon → Andijon Viloyati)
  if (zones.length > 0 && regionOptions.length > 0 && regions.size === 0) {
    for (const z of zones) {
      const zk = normKeyTerritoryMatch(z);
      for (const o of regionOptions) {
        const lk = normKeyTerritoryMatch(o.label);
        const vk = normKeyTerritoryMatch(o.value);
        if (lk.includes(zk) || vk.includes(zk) || zk.includes(lk) || territoryNamesEqual(o.label, z)) {
          regions.add(trimText(o.value) || trimText(o.label));
        }
      }
    }
  }

  // Agar oblast tanlangan bo‘lsa — faqat shu oblast ostidagi shaharlarni qoldirish (hints)
  if (regionsSel.length > 0 && cityHints && cityOptions.length > 0) {
    const scoped = new Set<string>();
    for (const opt of cityOptions) {
      const hint = pickCityTerritoryHint(cityHints, opt.value);
      if (!hint) continue;
      const ok = regionsSel.some(
        (r) =>
          (hint.region_stored && territoryNamesEqual(hint.region_stored, r)) ||
          (hint.region_label && territoryNamesEqual(hint.region_label, r))
      );
      if (ok) scoped.add(opt.value);
    }
    // Tree cities already in `cities`; merge scoped
    for (const c of scoped) cities.add(c);
  }

  return {
    regions: Array.from(regions).sort((a, b) => a.localeCompare(b, "ru")),
    cities: Array.from(cities).sort((a, b) => a.localeCompare(b, "ru"))
  };
}

function findTerritoryNodesByName(
  nodes: TerritoryNode[] | undefined,
  want: string
): TerritoryNode[] {
  const target = trimText(want);
  if (!target) return [];
  const out: TerritoryNode[] = [];
  const walk = (list: TerritoryNode[]) => {
    for (const n of list) {
      if (n.active === false) continue;
      if (territoryNamesEqual(n.name, target)) out.push(n);
      if (n.children?.length) walk(n.children);
    }
  };
  walk(nodes ?? []);
  return out;
}

/** Daraxt nomlarini dropdown `value` lariga moslash (label/value / normKey). */
export function matchTerritoryNamesToOptionValues(
  names: string[],
  options: RefSelectOption[]
): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of names) {
    const name = trimText(raw);
    if (!name) continue;
    const hit = options.find(
      (o) =>
        territoryNamesEqual(o.value, name) ||
        territoryNamesEqual(o.label, name)
    );
    const value = trimText(hit?.value ?? name);
    if (!value || seen.has(normKeyTerritoryMatch(value))) continue;
    seen.add(normKeyTerritoryMatch(value));
    out.push(value);
  }
  return out;
}

function collectTreeNamesByDepth(
  nodes: TerritoryNode[] | undefined
): { zones: Set<string>; regions: Set<string>; cities: Set<string>; zoneByRegion: Map<string, string> } {
  const zones = new Set<string>();
  const regions = new Set<string>();
  const cities = new Set<string>();
  const zoneByRegion = new Map<string, string>();

  const walk = (list: TerritoryNode[], depth: number, path: string[]) => {
    for (const n of list) {
      if (n.active === false) continue;
      const name = trimText(n.name);
      if (!name) continue;
      const next = [...path, name];
      if (depth === 0) zones.add(name);
      else if (depth === 1) {
        regions.add(name);
        if (next[0]) zoneByRegion.set(normKeyTerritoryMatch(name), next[0]);
      } else if (depth === 2) cities.add(name);
      if (n.children?.length) walk(n.children, depth + 1, next);
    }
  };
  walk(nodes ?? [], 0, []);
  return { zones, regions, cities, zoneByRegion };
}

function setHasTerritoryName(set: Set<string>, raw: string): string | null {
  const t = trimText(raw);
  if (!t) return null;
  for (const name of set) {
    if (territoryNamesEqual(name, t)) return name;
  }
  return null;
}

/**
 * Work-slot multi-select: noto‘g‘ri saqlangan tokenlarni daraxtga moslab qayta joylashtirish.
 * Masalan oblastlar `zones` ga tushib qolgan bo‘lsa — regions ga ko‘chiriladi va ota zona qo‘shiladi.
 */
export function normalizeWorkSlotTerritoryLists(
  lists: { zones: string[]; regions: string[]; cities: string[] },
  territoryNodes: TerritoryNode[] | undefined
): { zones: string[]; regions: string[]; cities: string[] } {
  if (!territoryNodes?.length) {
    return {
      zones: uniqSorted(lists.zones),
      regions: uniqSorted(lists.regions),
      cities: uniqSorted(lists.cities)
    };
  }

  const tree = collectTreeNamesByDepth(territoryNodes);
  const zones: string[] = [];
  const regions: string[] = [];
  const cities: string[] = [];
  const pushUnique = (arr: string[], value: string) => {
    if (!arr.some((x) => territoryNamesEqual(x, value))) arr.push(value);
  };

  const classifyToken = (raw: string) => {
    const asZone = setHasTerritoryName(tree.zones, raw);
    if (asZone) {
      pushUnique(zones, asZone);
      return;
    }
    const asRegion = setHasTerritoryName(tree.regions, raw);
    if (asRegion) {
      pushUnique(regions, asRegion);
      const parent = tree.zoneByRegion.get(normKeyTerritoryMatch(asRegion));
      if (parent) pushUnique(zones, parent);
      return;
    }
    const asCity = setHasTerritoryName(tree.cities, raw);
    if (asCity) {
      pushUnique(cities, asCity);
      return;
    }
    // Daraxtga mos kelmasa — zona sifatida saqlaymiz (eski erkin matn).
    pushUnique(zones, trimText(raw));
  };

  for (const z of lists.zones) classifyToken(z);
  for (const r of lists.regions) classifyToken(r);
  for (const c of lists.cities) {
    const asCity = setHasTerritoryName(tree.cities, c);
    if (asCity) {
      pushUnique(cities, asCity);
      continue;
    }
    // Shahar o‘rniga oblast yozilgan bo‘lishi mumkin
    classifyToken(c);
  }

  // Oblastlar uchun ota zonani kafolatlash
  for (const r of [...regions]) {
    const parent = tree.zoneByRegion.get(normKeyTerritoryMatch(r));
    if (parent) pushUnique(zones, parent);
  }

  return {
    zones: uniqSorted(zones),
    regions: uniqSorted(regions),
    cities: uniqSorted(cities)
  };
}

function toSelectOptions(values: string[], currentValue: string): RefSelectOption[] {
  const merged = uniqSorted([currentValue, ...values]);
  return merged.map((v) => ({ value: v, label: v }));
}

/**
 * Kaskad tanlash: Зона -> Область -> Город.
 * Zona tanlanganda region/city faqat shu zona ostidagi daraxt + mos refs/live.
 *
 * Agar `territory_nodes` bor bo‘lsa — daraxt asos; `live` berilsa (has-data)
 * daraxt ∩ live (bo‘sh oblastlar chiqmasin). `live` yo‘q — editorlar uchun to‘liq daraxt.
 */
export function buildZoneRegionCityCascadeOptions(
  refs: ClientRefsTerritoryBundle | undefined,
  live: ClientBalanceTerritoryOptions | undefined,
  territoryNodes: TerritoryNode[] | undefined,
  current: { zone: string; region: string; city: string }
): { zones: RefSelectOption[]; regions: RefSelectOption[]; cities: RefSelectOption[] } {
  const zoneList = splitFilterCodes(current.zone);
  const regionList = splitFilterCodes(current.region);
  const hasTerritoryTree = (territoryNodes?.length ?? 0) > 0;
  if (hasTerritoryTree) {
    const treeOnly = buildTerritoryTreeOnlyCascade(territoryNodes, {
      zones: zoneList,
      regions: regionList
    });
    const labeled = {
      ...treeOnly,
      cities: treeOnly.cities.map((o) => ({
        value: o.value,
        label: cityOptionLabel(o.value, o.label)
      }))
    };
    if (!live) return labeled;
    return intersectCascadeOptionsWithLive(
      labeled,
      live,
      refs?.city_options,
      zoneList.length === 0 && regionList.length === 0
    );
  }

  const tree = collectTreeZoneRegionCity(territoryNodes, current.zone, current.region);
  const wantZone = trimText(current.zone);
  const wantRegion = trimText(current.region);

  const zones = toSelectOptions(
    uniqSorted([...(refs?.zones ?? []), ...(live?.zones ?? []), ...tree.zones]),
    current.zone
  );

  const regionOpts = filterRefOptionsForCascade(
    Boolean(wantZone),
    false,
    refs?.region_options as RefSelectOption[] | undefined,
    tree.regions,
    current.region
  );
  const regionFallback = cascadeChildFallback(
    Boolean(wantZone),
    false,
    tree.regions,
    refs?.regions,
    live?.regions,
    refs?.region_options as RefSelectOption[] | undefined
  );
  const regions = dedupeRefSelectOptionsByTerritoryDisplayName(
    mergeRefSelectOptions(current.region, regionOpts, regionFallback)
  );

  const cityOpts = filterRefOptionsForCascade(
    Boolean(wantZone || wantRegion),
    false,
    refs?.city_options as RefSelectOption[] | undefined,
    tree.cities,
    current.city
  );
  const cityFallback = cascadeChildFallback(
    Boolean(wantZone || wantRegion),
    false,
    tree.cities,
    refs?.cities,
    live?.cities,
    refs?.city_options as RefSelectOption[] | undefined
  );
  const cities = dedupeRefSelectOptionsByTerritoryDisplayName(
    mergeRefSelectOptions(current.city, cityOpts, cityFallback)
  ).map((o) => ({
    value: o.value,
    label: cityStoredCodeToDisplayLabel(o.value, o.label)
  }));

  return { zones, regions, cities };
}

function optionInLiveSet(
  opt: RefSelectOption,
  allowed: Set<string>
): boolean {
  if (allowed.size === 0) return false;
  const v = trimText(opt.value);
  const l = trimText(opt.label) || v;
  if (v && allowed.has(normKeyTerritoryMatch(v))) return true;
  if (l && allowed.has(normKeyTerritoryMatch(l))) return true;
  return false;
}

function allowedCityMatchKeys(
  names: string[],
  cityOptions?: { value?: string | null; label?: string | null }[]
): Set<string> {
  const s = new Set<string>();
  for (const n of names) {
    for (const k of cityFilterMatchKeys(n)) s.add(k);
    const hit = (cityOptions ?? []).find((o) => String(o.value ?? "").trim() === n.trim());
    if (hit?.label) {
      for (const k of cityFilterMatchKeys(String(hit.label))) s.add(k);
    }
  }
  return s;
}

function optionInLiveCitySet(opt: RefSelectOption, allowed: Set<string>): boolean {
  if (allowed.size === 0) return false;
  return cityFilterMatchKeys(opt.value, opt.label).some((k) => allowed.has(k));
}

function cityOptionLabel(value: string, label: string): string {
  if (looksLikeTerritoryStoredCode(value) || looksLikeTerritoryStoredCode(label)) {
    return cityFilterDisplayLabel(value, [{ value, label }]);
  }
  return label || value;
}

function appendUnmatchedLiveCities(
  cities: RefSelectOption[],
  liveCities: string[],
  cityOptions: { value: string; label?: string | null }[] | undefined
): RefSelectOption[] {
  const matched = new Set<string>();
  for (const o of cities) {
    for (const k of cityFilterMatchKeys(o.value, o.label)) matched.add(k);
  }
  const extra: RefSelectOption[] = [];
  for (const live of liveCities) {
    const raw = trimText(live);
    if (!raw) continue;
    const label = cityFilterDisplayLabel(raw, cityOptions);
    const keys = [...cityFilterMatchKeys(raw, label), ...cityFilterMatchKeys(label)];
    if (keys.some((k) => matched.has(k))) continue;
    extra.push({ value: raw, label });
    for (const k of keys) matched.add(k);
  }
  return extra.length === 0 ? cities : [...cities, ...extra];
}

/** Data-screen: daraxt variantlarini faqat live (has-data) to‘plami bilan kesish. */
export function intersectCascadeOptionsWithLive(
  cascade: { zones: RefSelectOption[]; regions: RefSelectOption[]; cities: RefSelectOption[] },
  live: ClientBalanceTerritoryOptions,
  cityOptions?: { value: string; label?: string | null }[],
  keepUnmatchedLiveCities = false
): { zones: RefSelectOption[]; regions: RefSelectOption[]; cities: RefSelectOption[] } {
  const zoneKeys = allowedNormKeys(live.zones ?? []);
  const regionKeys = allowedNormKeys(live.regions ?? []);
  const cityKeys = allowedCityMatchKeys(live.cities ?? [], cityOptions);
  const cities = cascade.cities
    .filter((o) => optionInLiveCitySet(o, cityKeys))
    .map((o) => ({ value: o.value, label: cityOptionLabel(o.value, o.label) }));
  return {
    zones: cascade.zones.filter((o) => optionInLiveSet(o, zoneKeys)),
    regions: cascade.regions.filter((o) => optionInLiveSet(o, regionKeys)),
    cities: keepUnmatchedLiveCities
      ? appendUnmatchedLiveCities(cities, live.cities ?? [], cityOptions)
      : cities
  };
}

/**
 * Faqat `territory_nodes`: depth0=zona, depth1=oblast, depth2=gorod.
 * Tanlangan zona/oblast bo‘yicha pastki ro‘yxatlar filtrlanadi.
 */
export function buildTerritoryTreeOnlyCascade(
  territoryNodes: TerritoryNode[] | undefined,
  selected: { zones: string[]; regions: string[] }
): { zones: RefSelectOption[]; regions: RefSelectOption[]; cities: RefSelectOption[] } {
  const zoneSel = uniqSorted(selected.zones);
  const regionSel = uniqSorted(selected.regions);

  const zones = new Set<string>();
  const regions = new Set<string>();
  const cities = new Set<string>();

  const walk = (list: TerritoryNode[], depth: number, path: string[]) => {
    for (const n of list) {
      if (n.active === false) continue;
      const name = trimText(n.name);
      if (!name) continue;
      const nextPath = [...path, name];
      if (depth === 0) {
        zones.add(name);
      } else if (depth === 1) {
        const zoneName = nextPath[0] ?? "";
        if (zoneSel.length === 0 || zoneSel.some((z) => territoryNamesEqual(z, zoneName))) {
          regions.add(name);
        }
      } else if (depth === 2) {
        const zoneName = nextPath[0] ?? "";
        const regionName = nextPath[1] ?? "";
        const zoneOk =
          zoneSel.length === 0 || zoneSel.some((z) => territoryNamesEqual(z, zoneName));
        const regionOk =
          regionSel.length === 0 || regionSel.some((r) => territoryNamesEqual(r, regionName));
        // Oblast tanlanganda ham zona mosligi majburiy (nomlar takrorlanmasin).
        if (regionSel.length > 0) {
          if (zoneOk && regionOk) cities.add(name);
        } else if (zoneOk) {
          cities.add(name);
        }
      }
      if (n.children?.length) walk(n.children, depth + 1, nextPath);
    }
  };
  walk(territoryNodes ?? [], 0, []);

  const toOpts = (names: string[]) =>
    names
      .sort((a, b) => a.localeCompare(b, "ru"))
      .map((v) => ({ value: v, label: v }));

  return {
    zones: toOpts(Array.from(zones)),
    regions: toOpts(Array.from(regions)),
    cities: toOpts(Array.from(cities)).map((o) => ({
      value: o.value,
      label: cityOptionLabel(o.value, o.label)
    }))
  };
}

/** Daraxt bo‘yicha pastki darajalarni to‘liq yig‘ish (bulk avto-tanlash). */
export function expandTerritoryTreeDescendants(
  territoryNodes: TerritoryNode[] | undefined,
  selectedZones: string[],
  selectedRegions: string[]
): { regions: string[]; cities: string[] } {
  const cascade = buildTerritoryTreeOnlyCascade(territoryNodes, {
    zones: selectedZones,
    regions: selectedRegions
  });
  // Agar faqat zona tanlangan — barcha oblast + shahar
  if (selectedZones.length > 0 && selectedRegions.length === 0) {
    return {
      regions: cascade.regions.map((o) => o.value),
      cities: cascade.cities.map((o) => o.value)
    };
  }
  // Oblast tanlangan — shaharlar
  if (selectedRegions.length > 0) {
    return {
      regions: selectedRegions,
      cities: cascade.cities.map((o) => o.value)
    };
  }
  return { regions: [], cities: [] };
}
