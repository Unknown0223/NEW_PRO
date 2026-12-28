import { cityStoredCodeToDisplayLabel } from "@/lib/city-territory-hint";
import { normKeyTerritoryMatch } from "@shared/territory-lalaku-seed";

export type CityFilterOption = { value?: string | null; label?: string | null };

function trimText(v: string | null | undefined): string {
  return String(v ?? "").trim();
}

/** Filtrda ko‘rinadigan shahar nomi. Kod faqat qidiruvda qoladi. */
export function cityFilterDisplayLabel(
  stored: string,
  cityOptions?: CityFilterOption[] | null
): string {
  const raw = trimText(stored);
  if (!raw) return "";
  const hit = (cityOptions ?? []).find((o) => trimText(o.value) === raw);
  return cityStoredCodeToDisplayLabel(raw, hit?.label ?? undefined);
}

export function cityFilterSelectOptions(
  values: string[],
  cityOptions?: CityFilterOption[] | null
): Array<{ value: string; label: string }> {
  const seen = new Set<string>();
  const out: Array<{ value: string; label: string }> = [];
  for (const value of values) {
    const raw = trimText(value);
    if (!raw || seen.has(raw)) continue;
    seen.add(raw);
    out.push({ value: raw, label: cityFilterDisplayLabel(raw, cityOptions) });
  }
  return out.sort((a, b) => a.label.localeCompare(b.label, "ru"));
}

export function cityFilterPickerItems(
  values: string[],
  cityOptions?: CityFilterOption[] | null
): Array<{ id: string; title: string; searchText: string }> {
  return cityFilterSelectOptions(values, cityOptions).map((o) => ({
    id: o.value,
    title: o.label,
    searchText: [o.label, o.value].filter(Boolean).join(" ")
  }));
}

/** Kod, nom va prefikssiz nom — live shahar daraxt nomi bilan moslashsin. */
export function cityFilterMatchKeys(value: string, label?: string | null): string[] {
  const keys = new Set<string>();
  const add = (raw: string) => {
    const t = trimText(raw);
    if (!t) return;
    keys.add(normKeyTerritoryMatch(t));
    const display = cityStoredCodeToDisplayLabel(t);
    if (display && display !== "—") keys.add(normKeyTerritoryMatch(display));
  };
  add(value);
  if (label) add(label);
  return [...keys];
}
