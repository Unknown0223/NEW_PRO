"use client";

import { useRef, useState } from "react";
import { Barcode, Box, Check, Image as ImageIcon, Plus, Trash, X } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  PRODUCT_UNIT_CUSTOM,
  PRODUCT_UNIT_OPTIONS,
  resolveUnitFromForm
} from "@/lib/product-units";
import {
  Field,
  MultiSelect,
  SectionTitle,
  Select,
  Switch,
  TextInput,
  type SelectOption
} from "./form-ui";
import {
  PACKAGING_TEMPLATES,
  calcVolume,
  type Packaging,
  type ProductAddForm
} from "./types";

export type CatalogRefs = {
  categories: SelectOption[];
  brands: SelectOption[];
  segments: SelectOption[];
  tradeDirections: SelectOption[];
};

interface StepProps {
  form: ProductAddForm;
  update: <K extends keyof ProductAddForm>(key: K, value: ProductAddForm[K]) => void;
  errors: Record<string, boolean>;
  catalogs: CatalogRefs;
}

const UNIT_OPTIONS: SelectOption[] = PRODUCT_UNIT_OPTIONS.map((o) => ({
  value: o.value,
  label: o.label
}));

export function MainInfoStep({ form, update, errors, catalogs }: StepProps) {
  const generateBarcode = () => {
    const code = `478${Math.floor(Math.random() * 1e10)
      .toString()
      .padStart(10, "0")}`;
    update("barcode", code);
  };

  return (
    <div className="space-y-6">
      <div>
        <SectionTitle>Основные данные</SectionTitle>
        <div className="grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2">
          <Field label="Наименование" required>
            <TextInput
              value={form.name}
              onChange={(v) => update("name", v)}
              placeholder="Наименование товара"
              error={errors.name}
            />
          </Field>
          <Field label="Категория" required>
            <Select
              value={form.categoryId}
              onChange={(v) => update("categoryId", v)}
              options={catalogs.categories}
              placeholder="Выберите категорию"
              error={errors.categoryId}
            />
          </Field>
          <Field label="Код товара (SKU)" hint={`${form.code.length} / 20`}>
            <TextInput
              value={form.code}
              onChange={(v) => v.length <= 20 && update("code", v)}
              placeholder="Например: PRD-0001"
              maxLength={20}
            />
          </Field>
          <Field label="Штрихкод">
            <TextInput
              value={form.barcode}
              onChange={(v) => update("barcode", v)}
              placeholder="Отсканируйте или введите"
              suffix={
                <button
                  type="button"
                  onClick={generateBarcode}
                  title="Сгенерировать штрихкод"
                  className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--salec-color-soft-success)] text-[var(--salec-color-action-primary)] transition-colors hover:bg-[var(--salec-color-soft-success)]"
                >
                  <Barcode className="h-4 w-4" />
                </button>
              }
            />
          </Field>
          <Field label="Единица измерения" required>
            <Select
              value={form.unit}
              onChange={(v) => update("unit", v)}
              options={UNIT_OPTIONS}
              error={errors.unit}
            />
          </Field>
          {form.unit === PRODUCT_UNIT_CUSTOM ? (
            <Field label="Другая единица" required>
              <TextInput
                value={form.unitCustom}
                onChange={(v) => update("unitCustom", v)}
                placeholder="Название единицы"
                error={errors.unitCustom}
              />
            </Field>
          ) : (
            <Field label="Количество в блоке">
              <TextInput
                type="number"
                value={form.blockCount}
                onChange={(v) => update("blockCount", v.replace(/[^0-9]/g, ""))}
                placeholder="0"
              />
            </Field>
          )}
          {form.unit === PRODUCT_UNIT_CUSTOM ? (
            <Field label="Количество в блоке">
              <TextInput
                type="number"
                value={form.blockCount}
                onChange={(v) => update("blockCount", v.replace(/[^0-9]/g, ""))}
                placeholder="0"
              />
            </Field>
          ) : null}
          <Field label="Бренд">
            <Select
              value={form.brandId}
              onChange={(v) => update("brandId", v)}
              options={catalogs.brands}
              placeholder="Выберите бренд"
            />
          </Field>
          <Field label="Сегмент">
            <MultiSelect
              values={form.segmentIds}
              onChange={(v) => update("segmentIds", v)}
              options={catalogs.segments}
              placeholder="Выберите сегмент"
            />
          </Field>
          <Field label="Направление торговли" required className="sm:col-span-2">
            <MultiSelect
              values={form.tradeDirectionIds}
              onChange={(v) => update("tradeDirectionIds", v)}
              options={catalogs.tradeDirections}
              placeholder="Выберите направление торговли"
              error={errors.tradeDirectionIds}
            />
          </Field>
        </div>
      </div>

      <div>
        <SectionTitle>Дополнительные данные</SectionTitle>
        <div className="grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2">
          <Field label="ТН ВЭД">
            <TextInput value={form.tnved} onChange={(v) => update("tnved", v)} placeholder="Код ТН ВЭД" />
          </Field>
          <Field label="Код ИКПУ">
            <TextInput value={form.ikpu} onChange={(v) => update("ikpu", v)} placeholder="Код ИКПУ" />
          </Field>
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3 sm:col-span-2">
            <div>
              <p className="text-sm font-medium text-slate-800">Статус</p>
              <p className="text-xs text-slate-500">
                Товар {form.active ? "активен — виден в продажах" : "неактивен — не виден в продажах"}
              </p>
            </div>
            <Switch
              checked={form.active}
              onChange={(v) => update("active", v)}
              label={form.active ? "Активен" : "Неактивен"}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export function DimensionsStep({ form, update }: StepProps) {
  const volume = calcVolume(form.width, form.height, form.length, form.dimensionUnit);
  const fileRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const readFile = (file: File) => {
    if (!file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => update("image", reader.result as string);
    reader.readAsDataURL(file);
  };

  const u = form.dimensionUnit === "m" ? "м" : "см";

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <div>
        <SectionTitle>Размеры</SectionTitle>

        <div className="mb-4 inline-flex rounded-xl bg-slate-100 p-1">
          {(["m", "cm"] as const).map((un) => (
            <button
              key={un}
              type="button"
              onClick={() => update("dimensionUnit", un)}
              className={cn(
                "rounded-lg px-4 py-1.5 text-sm font-medium transition-colors",
                form.dimensionUnit === un
                  ? "bg-white text-[var(--salec-color-action-primary)] shadow-sm"
                  : "text-slate-500 hover:text-slate-700"
              )}
            >
              {un === "m" ? "В метрах" : "В сантиметрах"}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-3 gap-3">
          <Field label={`Ширина (${u})`}>
            <TextInput type="number" value={form.width} onChange={(v) => update("width", v)} placeholder="0" />
          </Field>
          <Field label={`Высота (${u})`}>
            <TextInput type="number" value={form.height} onChange={(v) => update("height", v)} placeholder="0" />
          </Field>
          <Field label={`Длина (${u})`}>
            <TextInput type="number" value={form.length} onChange={(v) => update("length", v)} placeholder="0" />
          </Field>
        </div>

        <div className="mt-4">
          <Field label="Вес (кг)">
            <TextInput type="number" value={form.weight} onChange={(v) => update("weight", v)} placeholder="0" />
          </Field>
        </div>

        <div className="mt-5 flex items-center gap-4 rounded-2xl border border-[color-mix(in_srgb,var(--salec-color-status-success)_25%,white)] bg-gradient-to-br from-[var(--salec-color-soft-success)] to-[var(--salec-color-soft-success)] p-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white text-[var(--salec-color-action-primary)] shadow-sm">
            <Box className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-medium tracking-wide text-[var(--salec-color-status-success)]/70 uppercase">Объём (в реальном времени)</p>
            <p className="text-2xl font-semibold text-[var(--salec-color-status-success)] tabular-nums">
              {volume.toFixed(3)} <span className="text-sm font-medium">m³</span>
            </p>
          </div>
        </div>
      </div>

      <div>
        <SectionTitle>Фото товара</SectionTitle>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => e.target.files?.[0] && readFile(e.target.files[0])}
        />
        {form.image ? (
          <div className="relative overflow-hidden rounded-2xl border border-slate-200">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={form.image} alt="Товар" className="h-64 w-full bg-slate-50 object-contain" />
            <button
              type="button"
              onClick={() => update("image", null)}
              className="absolute top-2 right-2 flex h-8 w-8 items-center justify-center rounded-lg bg-white/90 text-slate-600 shadow transition-colors hover:text-rose-500"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              e.dataTransfer.files?.[0] && readFile(e.dataTransfer.files[0]);
            }}
            className={cn(
              "flex h-64 w-full flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed transition-colors",
              dragging
                ? "border-[var(--salec-color-action-primary)] bg-[var(--salec-color-soft-success)]"
                : "border-slate-200 bg-slate-50/60 hover:border-[color-mix(in_srgb,var(--salec-color-status-success)_45%,white)] hover:bg-[var(--salec-color-soft-success)]/40"
            )}
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-white text-slate-400 shadow-sm">
              <ImageIcon className="h-6 w-6" />
            </span>
            <span className="text-sm font-medium text-slate-600">Перетащите изображение сюда</span>
            <span className="text-xs text-slate-400">или нажмите, чтобы выбрать на компьютере (PNG, JPG)</span>
          </button>
        )}
      </div>
    </div>
  );
}

export function PackagingStep({ form, update }: StepProps) {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<Omit<Packaging, "id" | "isMain">>({
    name: "",
    quantity: "",
    width: "",
    height: "",
    length: ""
  });

  const addPackaging = () => {
    if (!draft.name.trim()) return;
    const pkg: Packaging = {
      ...draft,
      id: Math.random().toString(36).slice(2),
      isMain: form.packagings.length === 0
    };
    update("packagings", [...form.packagings, pkg]);
    setDraft({ name: "", quantity: "", width: "", height: "", length: "" });
    setAdding(false);
  };

  const setMain = (id: string) =>
    update(
      "packagings",
      form.packagings.map((p) => ({ ...p, isMain: p.id === id }))
    );

  const remove = (id: string) => {
    const rest = form.packagings.filter((p) => p.id !== id);
    if (rest.length > 0 && !rest.some((p) => p.isMain)) rest[0].isMain = true;
    update("packagings", rest);
  };

  return (
    <div>
      <SectionTitle>Упаковки</SectionTitle>

      <p className="mb-2 text-xs font-medium tracking-wide text-slate-400 uppercase">Выбрать из шаблона</p>
      <div className="mb-5 flex flex-wrap gap-2">
        {PACKAGING_TEMPLATES.map((t) => (
          <button
            key={t.label}
            type="button"
            onClick={() =>
              update("packagings", [
                ...form.packagings,
                {
                  name: t.name,
                  quantity: t.quantity,
                  width: t.width,
                  height: t.height,
                  length: t.length,
                  id: Math.random().toString(36).slice(2),
                  isMain: form.packagings.length === 0
                }
              ])
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:border-[color-mix(in_srgb,var(--salec-color-status-success)_45%,white)] hover:bg-[var(--salec-color-soft-success)] hover:text-[var(--salec-color-status-success)]"
          >
            <Box className="h-3.5 w-3.5" />
            {t.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {form.packagings.map((p) => (
          <div
            key={p.id}
            className={cn(
              "relative rounded-2xl border p-4 transition-colors",
              p.isMain
                ? "border-[color-mix(in_srgb,var(--salec-color-status-success)_45%,white)] bg-[var(--salec-color-soft-success)]/50 ring-2 ring-[color-mix(in_srgb,var(--salec-color-soft-success)_10%,transparent)]"
                : "border-slate-200 bg-white hover:border-slate-300"
            )}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-3">
                <span
                  className={cn(
                    "flex h-9 w-9 items-center justify-center rounded-xl",
                    p.isMain ? "bg-[var(--salec-color-action-primary)] text-white" : "bg-slate-100 text-slate-500"
                  )}
                >
                  <Box className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-800">{p.name}</p>
                  <p className="text-xs text-slate-500">{p.quantity ? `${p.quantity} шт.` : "—"}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => remove(p.id)}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-500"
              >
                <Trash className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] font-medium">
              {[`Ш:${p.width || "0"}`, `В:${p.height || "0"}`, `Д:${p.length || "0"}`].map((d) => (
                <span key={d} className="rounded-md bg-white px-2 py-0.5 text-slate-600 ring-1 ring-slate-200">
                  {d} см
                </span>
              ))}
              <span className="ml-auto rounded-md bg-slate-800 px-2 py-0.5 text-white tabular-nums">
                {calcVolume(p.width, p.height, p.length, "cm").toFixed(3)} m³
              </span>
            </div>
            <button
              type="button"
              onClick={() => setMain(p.id)}
              className={cn(
                "mt-3 flex items-center gap-1.5 text-xs font-medium transition-colors",
                p.isMain ? "text-[var(--salec-color-action-primary)]" : "text-slate-400 hover:text-[var(--salec-color-action-primary)]"
              )}
            >
              <span
                className={cn(
                  "flex h-4 w-4 items-center justify-center rounded border transition-colors",
                  p.isMain ? "border-[var(--salec-color-action-primary)] bg-[var(--salec-color-action-primary)] text-white" : "border-slate-300"
                )}
              >
                {p.isMain ? <Check className="h-3 w-3" /> : null}
              </span>
              Основная упаковка
            </button>
          </div>
        ))}

        {adding ? (
          <div className="rounded-2xl border-2 border-dashed border-[color-mix(in_srgb,var(--salec-color-status-success)_45%,white)] bg-[var(--salec-color-soft-success)]/30 p-4 sm:col-span-2">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <Field label="Название" className="col-span-2">
                <TextInput
                  value={draft.name}
                  onChange={(v) => setDraft({ ...draft, name: v })}
                  placeholder="Коробка"
                />
              </Field>
              <Field label="Количество">
                <TextInput
                  type="number"
                  value={draft.quantity}
                  onChange={(v) => setDraft({ ...draft, quantity: v })}
                  placeholder="12"
                />
              </Field>
              <Field label="Ш (см)">
                <TextInput
                  type="number"
                  value={draft.width}
                  onChange={(v) => setDraft({ ...draft, width: v })}
                  placeholder="0"
                />
              </Field>
              <Field label="В / Д (см)">
                <div className="flex gap-2">
                  <TextInput
                    type="number"
                    value={draft.height}
                    onChange={(v) => setDraft({ ...draft, height: v })}
                    placeholder="В"
                  />
                  <TextInput
                    type="number"
                    value={draft.length}
                    onChange={(v) => setDraft({ ...draft, length: v })}
                    placeholder="Д"
                  />
                </div>
              </Field>
            </div>
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAdding(false)}
                className="rounded-xl px-4 py-2 text-sm font-medium text-slate-500 transition-colors hover:bg-slate-100"
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={addPackaging}
                disabled={!draft.name.trim()}
                className="rounded-xl bg-[var(--salec-color-action-primary)] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[var(--salec-color-action-primary-hover)] disabled:opacity-40"
              >
                Добавить
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="flex min-h-28 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-200 text-slate-400 transition-colors hover:border-[color-mix(in_srgb,var(--salec-color-status-success)_45%,white)] hover:bg-[var(--salec-color-soft-success)]/40 hover:text-[var(--salec-color-action-primary)]"
          >
            <Plus className="h-5 w-5" />
            <span className="text-sm font-medium">Добавить упаковку</span>
          </button>
        )}
      </div>

      {form.packagings.length === 0 && !adding ? (
        <p className="mt-4 text-center text-xs text-slate-400">
          Упаковки пока не добавлены. Выберите шаблон или добавьте новую.
        </p>
      ) : null}
    </div>
  );
}

export function validateMainStep(form: ProductAddForm): Record<string, boolean> {
  const unitOk =
    form.unit !== PRODUCT_UNIT_CUSTOM ? Boolean(form.unit) : Boolean(form.unitCustom.trim());
  return {
    name: !form.name.trim(),
    categoryId: !form.categoryId,
    unit: !unitOk,
    unitCustom: form.unit === PRODUCT_UNIT_CUSTOM && !form.unitCustom.trim(),
    tradeDirectionIds: form.tradeDirectionIds.length === 0
  };
}

export function parseDim(s: string): number | null {
  const t = s.replace(",", ".").trim();
  if (t === "") return null;
  const n = Number.parseFloat(t);
  return Number.isFinite(n) ? n : null;
}

export function buildProductPayload(form: ProductAddForm): Record<string, unknown> {
  const cid = Number.parseInt(form.categoryId, 10);
  const unit = resolveUnitFromForm(form.unit, form.unitCustom);
  let finalSku = form.code.trim();
  if (!finalSku) finalSku = `NEW-${Date.now().toString(36)}`;

  const L = parseDim(form.length);
  const Wd = parseDim(form.width);
  const Ht = parseDim(form.height);
  let length_cm: string | null = null;
  let width_cm: string | null = null;
  let height_cm: string | null = null;
  let volume_m3: string | null = null;
  if (L != null && Wd != null && Ht != null && L > 0 && Wd > 0 && Ht > 0) {
    if (form.dimensionUnit === "m") {
      length_cm = String(L * 100);
      width_cm = String(Wd * 100);
      height_cm = String(Ht * 100);
      volume_m3 = String(L * Wd * Ht);
    } else {
      length_cm = String(L);
      width_cm = String(Wd);
      height_cm = String(Ht);
      volume_m3 = String((L * Wd * Ht) / 1_000_000);
    }
  }

  const segmentIds = form.segmentIds
    .map((id) => Number.parseInt(id, 10))
    .filter((id) => Number.isFinite(id) && id > 0);
  const tradeDirectionIds = form.tradeDirectionIds
    .map((id) => Number.parseInt(id, 10))
    .filter((id) => Number.isFinite(id) && id > 0);

  const packagings = form.packagings
    .filter((p) => p.name.trim())
    .map((p, index) => ({
      name: p.name.trim(),
      quantity: (() => {
        const n = Number.parseInt(p.quantity.replace(/[^0-9]/g, ""), 10);
        return Number.isFinite(n) && n > 0 ? n : null;
      })(),
      width_cm: parseDim(p.width),
      height_cm: parseDim(p.height),
      length_cm: parseDim(p.length),
      is_main: p.isMain,
      sort_order: index
    }));

  return {
    sku: finalSku,
    name: form.name.trim(),
    unit: unit || "dona",
    category_id: cid,
    is_active: form.active,
    barcode: form.barcode.trim() || null,
    ikpu_code: form.ikpu.trim() || null,
    hs_code: form.tnved.trim().slice(0, 32) || null,
    brand_id: form.brandId ? Number.parseInt(form.brandId, 10) : null,
    segment_ids: segmentIds.length ? segmentIds : undefined,
    segment_id: segmentIds[0] ?? null,
    trade_direction_ids: tradeDirectionIds.length ? tradeDirectionIds : undefined,
    image_url: form.image?.trim() || null,
    packagings: packagings.length ? packagings : undefined,
    weight_kg: form.weight.trim() === "" ? null : form.weight.trim(),
    qty_per_block: (() => {
      if (form.blockCount.trim() === "") return null;
      const n = Number.parseInt(form.blockCount.replace(/[^0-9]/g, ""), 10);
      return Number.isFinite(n) ? n : null;
    })(),
    dimension_unit: form.dimensionUnit,
    width_cm,
    height_cm,
    length_cm,
    volume_m3
  };
}
