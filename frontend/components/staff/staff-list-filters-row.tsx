"use client";

import { cityFilterDisplayLabel } from "@/lib/city-filter-picker";
import { useCityFilterOptions } from "@/lib/use-city-filter-options";
import { StaffFilterSelect } from "@/components/staff/staff-workspace-shell";

type Props = {
  draftBranch: string;
  onDraftBranch: (v: string) => void;
  branchOptions: string[];
  draftPosition?: string;
  onDraftPosition?: (v: string) => void;
  positionOptions?: string[];
  draftRole?: string;
  onDraftRole?: (v: string) => void;
  roleOptions?: Array<{ value: string; label: string }>;
  draftTd?: string;
  onDraftTd?: (v: string) => void;
  tradeDirectionOptions?: string[];
  draftOblast?: string;
  onDraftOblast?: (v: string) => void;
  oblastOptions?: string[];
  draftCity?: string;
  onDraftCity?: (v: string) => void;
  cityOptions?: string[];
  draftWarehouseId?: string;
  onDraftWarehouseId?: (v: string) => void;
  warehouseOptions?: Array<{ id: number; name: string }>;
};

/** Hodimlar ro‘yxatlari uchun umumiy filtr qatori (filial / lavozim / rol / TD / oblast / shahar / ombor). */
export function StaffListFiltersRow({
  draftBranch,
  onDraftBranch,
  branchOptions,
  draftPosition,
  onDraftPosition,
  positionOptions,
  draftRole,
  onDraftRole,
  roleOptions,
  draftTd,
  onDraftTd,
  tradeDirectionOptions,
  draftOblast,
  onDraftOblast,
  oblastOptions,
  draftCity,
  onDraftCity,
  cityOptions,
  draftWarehouseId,
  onDraftWarehouseId,
  warehouseOptions
}: Props) {
  const cityFilterOptions = useCityFilterOptions();
  return (
    <>
      <StaffFilterSelect
        label="Филиалы"
        value={draftBranch}
        onChange={onDraftBranch}
        emptyLabel="Все филиалы"
      >
        {branchOptions.map((b) => (
          <option key={`br-${b}`} value={b}>
            {b}
          </option>
        ))}
      </StaffFilterSelect>
      {onDraftTd && tradeDirectionOptions ? (
        <StaffFilterSelect
          label="Направление торговли"
          value={draftTd ?? ""}
          onChange={onDraftTd}
          emptyLabel="Все направления"
        >
          {tradeDirectionOptions.map((t) => (
            <option key={`td-${t}`} value={t}>
              {t}
            </option>
          ))}
        </StaffFilterSelect>
      ) : null}
      {onDraftRole && roleOptions ? (
        <StaffFilterSelect
          label="Системная роль"
          value={draftRole ?? ""}
          onChange={onDraftRole}
          emptyLabel="Все роли"
        >
          {roleOptions.map((r) => (
            <option key={`role-${r.value}`} value={r.value}>
              {r.label}
            </option>
          ))}
        </StaffFilterSelect>
      ) : null}
      {onDraftPosition && positionOptions ? (
        <StaffFilterSelect
          label="Должность"
          value={draftPosition ?? ""}
          onChange={onDraftPosition}
          emptyLabel="Все должности"
        >
          {positionOptions.map((p) => (
            <option key={`pos-${p}`} value={p}>
              {p}
            </option>
          ))}
        </StaffFilterSelect>
      ) : null}
      {onDraftOblast && oblastOptions ? (
        <StaffFilterSelect
          label="Область"
          value={draftOblast ?? ""}
          onChange={(v) => {
            onDraftOblast(v);
            onDraftCity?.("");
          }}
          emptyLabel="Все области"
        >
          {oblastOptions.map((t) => (
            <option key={`obl-${t}`} value={t}>
              {t}
            </option>
          ))}
        </StaffFilterSelect>
      ) : null}
      {onDraftCity && cityOptions ? (
        <StaffFilterSelect
          label="Город"
          value={draftCity ?? ""}
          onChange={onDraftCity}
          emptyLabel="Все города"
        >
          {cityOptions.map((t) => (
            <option key={`city-${t}`} value={t}>
              {cityFilterDisplayLabel(t, cityFilterOptions)}
            </option>
          ))}
        </StaffFilterSelect>
      ) : null}
      {onDraftWarehouseId && warehouseOptions ? (
        <StaffFilterSelect
          label="Склад"
          value={draftWarehouseId ?? ""}
          onChange={onDraftWarehouseId}
          emptyLabel="Все склады"
        >
          {warehouseOptions.map((w) => (
            <option key={`wh-${w.id}`} value={String(w.id)}>
              {w.name}
            </option>
          ))}
        </StaffFilterSelect>
      ) : null}
    </>
  );
}
