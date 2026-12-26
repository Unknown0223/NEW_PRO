"use client";

import { useRef, useState, type Dispatch, type SetStateAction } from "react";
import { CalendarDays, RotateCcw } from "lucide-react";
import { FilterSelect } from "@/components/ui/filter-select";
import { Button } from "@/components/ui/button";
import { DateRangePopover, formatDateRangeButton } from "@/components/ui/date-range-popover";
import { cn } from "@/lib/utils";
import { Multi } from "../client-sales-sdc/multi";
import { cityFilterPickerItems } from "@/lib/city-filter-picker";
import type { ClientRefs, Cs2Draft, FilterOptions } from "./types";

const DATE_TYPES = [
  { id: "order_date", label: "Дата заказа" },
  { id: "shipped_date", label: "Дата отправки" },
  { id: "delivered_date", label: "Дата доставки" },
  { id: "created_date", label: "Дата создания" }
];

const ORDER_TYPE_LABELS: Record<string, string> = {
  order: "Заказ",
  return: "Возврат с полки",
  exchange: "Обмен",
  return_by_order: "Возврат по заказу"
};

const asItems = (rows: string[]) => rows.map((x) => ({ id: x, title: x }));

function territoryRegions(draft: Cs2Draft, opts: FilterOptions | undefined, refs: ClientRefs | undefined, refRegions: string[]) {
  const zone = draft.territory_1_list[0] ?? "";
  if (!zone) return (refs?.regions?.length ? refs.regions : refRegions.length ? refRegions : opts?.territory_2) ?? [];
  return opts?.regions_by_zone?.[zone] ?? [];
}

function territoryCities(draft: Cs2Draft, opts: FilterOptions | undefined, refs: ClientRefs | undefined, refCities: string[]) {
  const zone = draft.territory_1_list[0] ?? "";
  const region = draft.territory_2_list[0] ?? "";
  if (!region) return (refs?.cities?.length ? refs.cities : refCities.length ? refCities : opts?.territory_3) ?? [];
  let cities = opts?.cities_by_zone_region?.[`${zone}|||${region}`] ?? [];
  if (cities.length === 0 && opts?.territory_tree?.length) {
    cities = opts.territory_tree
      .filter((x) => (!zone || (x.zone ?? "") === zone) && (x.region ?? "") === region)
      .map((x) => x.city)
      .filter(Boolean);
  }
  if (cities.length === 0) cities = [...(refs?.cities ?? []), ...refCities, ...(opts?.territory_3 ?? [])];
  return [...new Set(cities)].sort((a, b) => a.localeCompare(b, "ru"));
}

export function Cs2FiltersBar({
  opts,
  refs,
  draft,
  setDraft,
  onApply,
  onReset
}: {
  opts: FilterOptions | undefined;
  refs: ClientRefs | undefined;
  draft: Cs2Draft;
  setDraft: Dispatch<SetStateAction<Cs2Draft>>;
  onApply: () => void;
  onReset: () => void;
}) {
  const [dateOpen, setDateOpen] = useState(false);
  const dateAnchorRef = useRef<HTMLButtonElement>(null);
  const patch = (p: Partial<Cs2Draft>) => setDraft((d) => ({ ...d, ...p }));

  const refRegions = (refs?.region_options ?? []).map((x) => String(x?.label ?? x?.value ?? "").trim()).filter(Boolean);
  const refCities = (refs?.city_options ?? []).map((x) => String(x?.value ?? "").trim()).filter(Boolean);
  const orderTypeOptions = Array.from(new Set([...(opts?.order_types ?? []), "order", "return", "exchange", "return_by_order"])).map((id) => ({ id, label: ORDER_TYPE_LABELS[id] ?? id }));
  const priceTypeItems = opts?.price_type_options?.length
    ? opts.price_type_options.map((x) => ({ id: x.id, title: x.label }))
    : asItems(opts?.price_types ?? []);
  const nameItems = (rows: Array<{ id: number; name: string }> | undefined) => (rows ?? []).map((x) => ({ id: String(x.id), title: x.name }));
  const brandItems = nameItems(opts?.brands);
  const tagItems = nameItems(opts?.client_tags);
  const sumInputClass = "h-9 rounded-md border border-input bg-background px-2 text-sm";
  const sumValue = (v: string) => v.replace(/[^\d.]/g, "");

  return (
    <div className="space-y-2 rounded border bg-card p-3">
      <div className="flex flex-wrap items-center justify-end gap-3">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="text-muted-foreground">Дата применяется по</span>
          {DATE_TYPES.map((dt) => (
            <label key={dt.id} className="inline-flex items-center gap-1.5">
              <input type="radio" className="accent-primary" checked={draft.date_type === dt.id} onChange={() => patch({ date_type: dt.id })} />
              {dt.label}
            </label>
          ))}
        </div>
        <button
          ref={dateAnchorRef}
          type="button"
          className={cn("inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-input bg-background px-2.5 text-xs", dateOpen && "border-primary/60 bg-primary/5")}
          onClick={() => setDateOpen((o) => !o)}
        >
          <CalendarDays className="h-3.5 w-3.5" />
          <span>{formatDateRangeButton(draft.from, draft.to)}</span>
        </button>
        <DateRangePopover
          open={dateOpen}
          onOpenChange={setDateOpen}
          anchorRef={dateAnchorRef}
          dateFrom={draft.from}
          dateTo={draft.to}
          onApply={({ dateFrom, dateTo }) => patch({ from: dateFrom, to: dateTo })}
        />
      </div>

      <div className="grid gap-2 md:grid-cols-4 xl:grid-cols-6">
        <Multi placeholder="Статус" searchPlaceholder="Поиск статуса" items={(opts?.statuses ?? []).map((x) => ({ id: x.id, title: x.label }))} values={draft.statuses} onChange={(statuses) => patch({ statuses })} />
        <Multi placeholder="Категория продукта" searchPlaceholder="Поиск категории" items={nameItems(opts?.categories)} values={draft.category_ids} onChange={(category_ids) => patch({ category_ids })} />
        <Multi placeholder="Продукт" searchPlaceholder="Поиск продукта" items={(opts?.products ?? []).map((x) => ({ id: String(x.id), title: x.name, searchText: [x.name, x.sku].filter(Boolean).join(" ") }))} values={draft.product_ids} onChange={(product_ids) => patch({ product_ids })} />
        <Multi placeholder="Группа товаров" searchPlaceholder="Поиск группы" items={nameItems(opts?.groups)} values={draft.product_group_ids} onChange={(product_group_ids) => patch({ product_group_ids })} />
        <Multi placeholder="День визита" searchPlaceholder="Выберите дни" items={(opts?.day_visit_options ?? []).map((x) => ({ id: String(x.id), title: x.label }))} values={draft.day_visit_iso} onChange={(day_visit_iso) => patch({ day_visit_iso })} />
        <Multi placeholder="Агент" searchPlaceholder="Поиск агента" items={(opts?.agents ?? []).map((x) => ({ id: String(x.id), title: x.name, searchText: [x.name, x.code].filter(Boolean).join(" ") }))} values={draft.agent_ids} onChange={(agent_ids) => patch({ agent_ids })} />
        <Multi placeholder="Категория клиента" searchPlaceholder="Поиск категории клиента" items={asItems(opts?.client_categories ?? [])} values={draft.client_categories} onChange={(client_categories) => patch({ client_categories })} />
        <Multi placeholder="Тип цен" searchPlaceholder="Поиск типа цен" items={priceTypeItems} values={draft.price_types} onChange={(price_types) => patch({ price_types })} />
        <FilterSelect emptyLabel="Тип заказ" value={draft.order_type} onChange={(e) => patch({ order_type: e.target.value })}>
          {orderTypeOptions.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
        </FilterSelect>
        <FilterSelect emptyLabel="Консигнация" value={draft.consignment_mode} onChange={(e) => patch({ consignment_mode: e.target.value })}>
          <option value="regular">Обычная</option>
          <option value="consignment">Для консигнации</option>
          <option value="all">Обе</option>
        </FilterSelect>
        <Multi placeholder="Сегменты" searchPlaceholder="Поиск сегмента" items={nameItems(opts?.segments)} values={draft.segment_ids} onChange={(segment_ids) => patch({ segment_ids })} />
        <Multi placeholder="Зона" searchPlaceholder="Поиск зоны" items={asItems((refs?.zones?.length ? refs.zones : opts?.territory_1) ?? [])} values={draft.territory_1_list} onChange={(v) => patch({ territory_1_list: v.slice(0, 1), territory_2_list: [], territory_3_list: [] })} />
        <Multi placeholder="Область" searchPlaceholder="Поиск области" items={asItems(territoryRegions(draft, opts, refs, refRegions))} values={draft.territory_2_list} onChange={(v) => patch({ territory_2_list: v.slice(0, 1), territory_3_list: [] })} />
        <Multi placeholder="Город" searchPlaceholder="Поиск города" items={cityFilterPickerItems(territoryCities(draft, opts, refs, refCities), refs?.city_options)} values={draft.territory_3_list} onChange={(v) => patch({ territory_3_list: v.slice(0, 1) })} />
        {brandItems.length > 0 ? <Multi placeholder="Бренд" searchPlaceholder="Поиск бренда" items={brandItems} values={draft.brand_ids} onChange={(brand_ids) => patch({ brand_ids })} /> : null}
        {tagItems.length > 0 ? <Multi placeholder="Теги клиента" searchPlaceholder="Поиск тега" items={tagItems} values={draft.client_tag_ids} onChange={(client_tag_ids) => patch({ client_tag_ids })} /> : null}
        <input type="text" inputMode="decimal" aria-label="Мин. сумма" placeholder="Мин. сумма" className={sumInputClass} value={draft.sum_from} onChange={(e) => patch({ sum_from: sumValue(e.target.value) })} />
        <input type="text" inputMode="decimal" aria-label="Макс. сумма" placeholder="Макс. сумма" className={sumInputClass} value={draft.sum_to} onChange={(e) => patch({ sum_to: sumValue(e.target.value) })} />
        <FilterSelect emptyLabel="Активность клиента" value={draft.client_activity} onChange={(e) => patch({ client_activity: e.target.value })}>
          <option value="inactive">Только неактивный</option>
          <option value="active">Только активный</option>
          <option value="all">Все</option>
        </FilterSelect>
      </div>
      <div className="flex justify-end gap-2">
        <Button variant="outline" size="icon" aria-label="Сбросить фильтры" onClick={onReset}>
          <RotateCcw className="h-4 w-4" />
        </Button>
        <Button onClick={onApply} className="h-9">Применить</Button>
      </div>
    </div>
  );
}
