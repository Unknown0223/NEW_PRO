import { api } from "@/lib/api";
import {
  priceTypeDisplayLabel,
  priceTypeOptionsFromResponse,
  type PriceTypeOption
} from "@/lib/price-type-label";

/** Katalogdagi nom; kalit saqlanadi, yorliqda kod chiqmaydi. */
function labelPriceTypeKeys(
  keys: string[],
  catalog: PriceTypeOption[]
): PriceTypeOption[] {
  const map = new Map<string, string>();
  for (const o of catalog) {
    const id = (o.id ?? "").trim();
    const label = (o.label ?? "").trim();
    if (!id || !label) continue;
    map.set(id, label);
    map.set(id.toLowerCase(), label);
  }
  return keys
    .map((raw) => raw.trim())
    .filter(Boolean)
    .map((id) => ({
      id,
      label: map.get(id) ?? map.get(id.toLowerCase()) ?? (priceTypeDisplayLabel(id) || id)
    }));
}

async function loadCatalogPriceTypeOptions(tenantSlug: string): Promise<PriceTypeOption[]> {
  const { data } = await api.get<{ data: string[]; options?: PriceTypeOption[] }>(
    `/api/${tenantSlug}/price-types`
  );
  return priceTypeOptionsFromResponse(data);
}

export async function loadCorrectionPriceTypeOptions(tenantSlug: string): Promise<PriceTypeOption[]> {
  const { data } = await api.get<{ data: string[] }>(
    `/api/${tenantSlug}/stock/correction-price-types`
  );
  const catalog = await loadCatalogPriceTypeOptions(tenantSlug).catch(() => []);
  return labelPriceTypeKeys(data.data, catalog);
}
