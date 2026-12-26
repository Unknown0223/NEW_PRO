"use client";

import { useRef, useState } from "react";
import { CalendarDays, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DateRangePopover, formatDateRangeButton } from "@/components/ui/date-range-popover";
import { cn } from "@/lib/utils";
import { Multi } from "./multi";
import { cityFilterPickerItems } from "@/lib/city-filter-picker";
import { useCityFilterOptions } from "@/lib/use-city-filter-options";
import type { Filters, Opt, SdcDraft } from "./types";

const asOpt = (rows: Array<{ id: string | number; title: string }>): Opt[] => rows.map((r) => ({ id: String(r.id), title: r.title }));

const DEFAULT_DATE_TYPES = [
  { id: "order_date", label: "Дата заказа" },
  { id: "shipped_date", label: "Дата отправки" },
  { id: "delivered_date", label: "Дата доставки" },
  { id: "created_date", label: "Дата создания" }
];

export function SdcFiltersBar({ opts, draft, setDraft, onApply, onReset }: { opts: Filters | undefined; draft: SdcDraft; setDraft: (next: SdcDraft) => void; onApply: () => void; onReset: () => void }) {
  const cityFilterOptions = useCityFilterOptions();
  const dateAnchorRef = useRef<HTMLButtonElement>(null);
  const [dateOpen, setDateOpen] = useState(false);
  const statusItems = (opts?.statuses ?? []).map((x) => ({ id: x.id, title: x.label }));
  const productItems = (opts?.products ?? []).map((x) => ({ id: String(x.id), title: x.name, searchText: [x.name, x.sku].filter(Boolean).join(" ") }));
  const staffItems = (rows: Array<{ id: number; name: string; code: string }> | undefined) => (rows ?? []).map((x) => ({ id: String(x.id), title: x.name, searchText: [x.name, x.code].filter(Boolean).join(" ") }));

  return (
    <div className="space-y-2 rounded border bg-card p-3">
      <div className="flex flex-wrap items-center justify-end gap-3">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="text-muted-foreground">Дата применяется по</span>
          {(opts?.date_types ?? DEFAULT_DATE_TYPES).map((dt) => (
            <label key={dt.id} className="inline-flex items-center gap-1.5">
              <input type="radio" className="accent-primary" checked={draft.date_type === dt.id} onChange={() => setDraft({ ...draft, date_type: dt.id })} />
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
        <DateRangePopover open={dateOpen} onOpenChange={setDateOpen} anchorRef={dateAnchorRef} dateFrom={draft.from} dateTo={draft.to} onApply={({ dateFrom, dateTo }) => setDraft({ ...draft, from: dateFrom, to: dateTo })} />
      </div>
      <div className="grid items-center gap-2 md:grid-cols-4 xl:grid-cols-6">
        <Multi placeholder="Статус" searchPlaceholder="Поиск статуса" items={statusItems} values={draft.statuses} onChange={(statuses) => setDraft({ ...draft, statuses })} />
        <Multi placeholder="Категория продукта" searchPlaceholder="Поиск категории" items={asOpt((opts?.categories ?? []).map((x) => ({ id: x.id, title: x.name })))} values={draft.category_ids} onChange={(category_ids) => setDraft({ ...draft, category_ids })} />
        <Multi placeholder="Продукт" searchPlaceholder="Поиск продукта" items={productItems} values={draft.product_ids} onChange={(product_ids) => setDraft({ ...draft, product_ids })} />
        <Multi placeholder="Группа товаров" searchPlaceholder="Поиск группы" items={asOpt((opts?.groups ?? []).map((x) => ({ id: x.id, title: x.name })))} values={draft.product_group_ids} onChange={(product_group_ids) => setDraft({ ...draft, product_group_ids })} />
        <Multi placeholder="День визита" searchPlaceholder="Выберите дни" items={(opts?.day_visit_options ?? []).map((x) => ({ id: String(x.id), title: x.label }))} values={draft.day_visit_iso} onChange={(day_visit_iso) => setDraft({ ...draft, day_visit_iso })} />
        <Multi placeholder="Супервайзер" searchPlaceholder="Поиск супервайзера" items={staffItems(opts?.supervisors)} values={draft.supervisor_ids} onChange={(supervisor_ids) => setDraft({ ...draft, supervisor_ids })} />
        <Multi placeholder="Агент" searchPlaceholder="Поиск агента" items={staffItems(opts?.agents)} values={draft.agent_ids} onChange={(agent_ids) => setDraft({ ...draft, agent_ids })} />
        <Multi placeholder="Категория клиента" searchPlaceholder="Поиск категории клиента" items={(opts?.client_categories ?? []).map((x) => ({ id: x, title: x }))} values={draft.client_categories} onChange={(client_categories) => setDraft({ ...draft, client_categories })} />
        <Multi placeholder="Тип цен" searchPlaceholder="Поиск типа цен" items={(opts?.price_type_options ?? (opts?.price_types ?? []).map((x) => ({ id: x, label: x }))).map((x) => ({ id: x.id, title: x.label }))} values={draft.price_types} onChange={(price_types) => setDraft({ ...draft, price_types })} />
        <Multi placeholder="Сегменты" searchPlaceholder="Поиск сегмента" items={asOpt((opts?.segments ?? []).map((x) => ({ id: x.id, title: x.name })))} values={draft.segment_ids} onChange={(segment_ids) => setDraft({ ...draft, segment_ids })} />
        <Multi placeholder="Город" searchPlaceholder="Поиск города" items={cityFilterPickerItems(opts?.territory_3 ?? [], cityFilterOptions)} values={draft.territory_3_list} onChange={(territory_3_list) => setDraft({ ...draft, territory_3_list: territory_3_list.slice(0, 1) })} />
        <div className="flex items-center justify-end gap-2">
          <Button variant="outline" size="icon" onClick={onReset}>
            <RotateCcw className="h-4 w-4" />
          </Button>
          <Button className="h-9" onClick={onApply}>Применить</Button>
        </div>
      </div>
    </div>
  );
}
