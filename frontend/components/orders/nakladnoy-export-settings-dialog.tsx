"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  DEFAULT_NAKLADNOY_EXPORT_PREFS,
  type NakladnoyExportPrefs,
  saveNakladnoyExportPrefs
} from "@/lib/order-nakladnoy";
import { useEffect, useState } from "react";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  prefs: NakladnoyExportPrefs;
  onSave: (next: NakladnoyExportPrefs) => void;
};

export function NakladnoyExportSettingsDialog({ open, onOpenChange, prefs, onSave }: Props) {
  const [draft, setDraft] = useState<NakladnoyExportPrefs>(prefs);

  useEffect(() => {
    if (open) setDraft(prefs);
  }, [open, prefs]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md sm:max-w-md" showCloseButton>
        <DialogHeader>
          <DialogTitle>Настройки экспорта накладных</DialogTitle>
          <DialogDescription>
            SKU/штрих-код и разбивка по листам для «Загруз зав.склада» и «Накладные 2.1.7»
            (в одном файле).
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-1">
          <fieldset className="space-y-2">
            <legend className="text-xs font-medium text-muted-foreground">Выберите тип кода</legend>
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="radio"
                name="nakladnoy-code"
                checked={draft.codeColumn === "sku"}
                onChange={() => setDraft((d) => ({ ...d, codeColumn: "sku" }))}
              />
              Код (SKU)
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="radio"
                name="nakladnoy-code"
                checked={draft.codeColumn === "barcode"}
                onChange={() => setDraft((d) => ({ ...d, codeColumn: "barcode" }))}
              />
              Штрих-код (если пусто — SKU)
            </label>
          </fieldset>

          <div className="space-y-2 border-t border-border pt-3">
            <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                checked={draft.separateSheets}
                onChange={(e) => setDraft((d) => ({ ...d, separateSheets: e.target.checked }))}
              />
              Отделить по листам
            </label>
            <p className="text-xs text-muted-foreground">
              Если включено, каждая группа — на отдельном листе. Если выключено, в загрузе — одна таблица,
              а в 2.1.7 — заказы на одном листе сверху вниз (у каждого 2 копии слева/справа).
            </p>
          </div>

          <fieldset
            className={`space-y-2 ${!draft.separateSheets ? "pointer-events-none opacity-50" : ""}`}
          >
            <legend className="text-xs font-medium text-muted-foreground">Выберите тип фильтрации</legend>
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="radio"
                name="nakladnoy-group"
                checked={draft.groupBy === "territory"}
                disabled={!draft.separateSheets}
                onChange={() => setDraft((d) => ({ ...d, groupBy: "territory" }))}
              />
              По территории
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="radio"
                name="nakladnoy-group"
                checked={draft.groupBy === "agent"}
                disabled={!draft.separateSheets}
                onChange={() => setDraft((d) => ({ ...d, groupBy: "agent" }))}
              />
              По агентам
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="radio"
                name="nakladnoy-group"
                checked={draft.groupBy === "expeditor"}
                disabled={!draft.separateSheets}
                onChange={() => setDraft((d) => ({ ...d, groupBy: "expeditor" }))}
              />
              По экспедиторам (доставщик)
            </label>
          </fieldset>

          <div className="rounded-md border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
            <Label className="text-[11px] uppercase tracking-wide">Накладные 2.1.7</Label>
            <p className="mt-1">
              Печать: A4 книжная, две копии рядом. Полная строка: клиент (тел), баланс, адрес, агент,
              экспедитор (имя), дата накладной. Для консигнации — «НА КОНСИГНАЦИЮ». Итог: Итог товары / бонус /
              Общий итог (сумма — только товары) и запись об оплате.
            </p>
          </div>
        </div>

        <DialogFooter className="border-0 bg-transparent p-0 sm:justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setDraft(DEFAULT_NAKLADNOY_EXPORT_PREFS);
            }}
          >
            По умолчанию
          </Button>
          <Button
            type="button"
            className="bg-[var(--salec-color-action-primary)] text-white hover:bg-[var(--salec-color-action-primary-hover)]"
            onClick={() => {
              saveNakladnoyExportPrefs(draft);
              onSave(draft);
              onOpenChange(false);
            }}
          >
            Сохранить
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
