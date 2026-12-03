"use client";

import { OrdersBulkDownloadModal } from "@/components/orders/orders-list/orders-bulk-download-modal";
import { OrdersNakladnoyPreviewModal } from "@/components/orders/orders-list/orders-nakladnoy-preview-modal";
import { Button } from "@/components/ui/button";
import { downloadBulkExportSelection } from "@/lib/bulk-export-download";
import type { BulkExportTemplateDef } from "@/lib/bulk-export-templates";
import {
  bulkExportTemplateKey,
  getAllVisibleTemplates,
  loadBulkExportPrefsStore,
  resolveNakladnoyPrefsForDownload,
  resolveWarehouseExportApiBody,
  type BulkExportPrefsStore
} from "@/lib/bulk-export-template-prefs";
import { invoicesDownloadPrefs } from "@/lib/invoices-nakladnoy-prefs";
import type { NakladnoyPreviewResponse } from "@/lib/nakladnoy-preview";
import {
  downloadOrdersNakladnoyXlsx,
  loadNakladnoyExportPrefs,
  type NakladnoyExportPrefs,
  type NakladnoyTemplateId
} from "@/lib/order-nakladnoy";
import { usePermissions } from "@/lib/use-permissions";
import { Download, Printer, X } from "lucide-react";
import { useMemo, useState } from "react";

type Props = {
  tenantSlug: string | null;
  selectedIds: number[];
  onClear: () => void;
};

function pickPreviewTemplate(store: BulkExportPrefsStore): BulkExportTemplateDef | null {
  const all = getAllVisibleTemplates(store).filter((t) => t.downloadKind === "nakladnoy");
  const inv = all.find((t) => t.category === "invoices");
  return inv ?? all[0] ?? null;
}

export function InvoicesNakladnoyBulkBar({ tenantSlug, selectedIds, onClear }: Props) {
  const { has } = usePermissions();
  const canCopy = has("orders.zakaz.copy");
  const ids = useMemo(() => selectedIds.filter((id) => Number.isFinite(id) && id > 0), [selectedIds]);

  const [prefsStore, setPrefsStore] = useState<BulkExportPrefsStore>(() => loadBulkExportPrefsStore());
  const [downloadOpen, setDownloadOpen] = useState(false);
  const [downloadPending, setDownloadPending] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewTemplate, setPreviewTemplate] = useState<BulkExportTemplateDef | null>(null);
  const [previewPrefs, setPreviewPrefs] = useState<NakladnoyExportPrefs>(invoicesDownloadPrefs(loadNakladnoyExportPrefs()));
  const [previewWarehouse, setPreviewWarehouse] = useState<ReturnType<typeof resolveWarehouseExportApiBody>>(undefined);
  const [previewInitial, setPreviewInitial] = useState<NakladnoyPreviewResponse | null>(null);
  const [previewDownloading, setPreviewDownloading] = useState(false);

  if (ids.length === 0) return null;

  const openDownload = () => {
    if (!canCopy) {
      setFeedback("Недостаточно прав для загрузки накладных (orders.zakaz.copy).");
      return;
    }
    const store = loadBulkExportPrefsStore();
    if (getAllVisibleTemplates(store).filter((t) => t.downloadKind === "nakladnoy").length === 0) {
      setFeedback("Нет шаблонов накладных. Включите их в настройках загрузки (Заявки).");
      return;
    }
    setPrefsStore(store);
    setDownloadError(null);
    setFeedback(null);
    setDownloadOpen(true);
  };

  const openPrint = () => {
    if (!canCopy) {
      setFeedback("Недостаточно прав для печати накладных.");
      return;
    }
    if (!tenantSlug) {
      setFeedback("Организация не определена.");
      return;
    }
    const store = loadBulkExportPrefsStore();
    const template = pickPreviewTemplate(store);
    if (!template) {
      setFeedback("Нет шаблонов накладных для просмотра.");
      return;
    }
    const base = invoicesDownloadPrefs(loadNakladnoyExportPrefs());
    const merged = resolveNakladnoyPrefsForDownload(store, template, base);
    setPreviewTemplate(template);
    setPreviewPrefs(invoicesDownloadPrefs(merged));
    setPreviewWarehouse(resolveWarehouseExportApiBody(store, template));
    setPreviewInitial(null);
    setPreviewOpen(true);
    setFeedback(null);
  };

  const onDownload = async (selectedKeys: Set<string>) => {
    if (!tenantSlug) {
      setDownloadError("Организация не определена.");
      return;
    }
    if (!canCopy) {
      setDownloadError("Недостаточно прав.");
      return;
    }
    const basePrefs = invoicesDownloadPrefs(loadNakladnoyExportPrefs());
    const items = getAllVisibleTemplates(prefsStore)
      .filter((t) => selectedKeys.has(bulkExportTemplateKey(t)) && t.downloadKind === "nakladnoy")
      .map((template) => ({
        template,
        prefs: invoicesDownloadPrefs(resolveNakladnoyPrefsForDownload(prefsStore, template, basePrefs)),
        warehouseExportOptions: resolveWarehouseExportApiBody(prefsStore, template)
      }));
    if (items.length === 0) {
      setDownloadError("Выберите хотя бы один шаблон накладной.");
      return;
    }
    setDownloadPending(true);
    setDownloadError(null);
    try {
      await downloadBulkExportSelection({
        tenantSlug,
        orderIds: ids,
        items
      });
      setDownloadOpen(false);
      setFeedback(`Скачано: ${items.length} шаблон(ов), документов: ${ids.length}.`);
    } catch (e: unknown) {
      setDownloadError(e instanceof Error ? e.message : "Не удалось скачать.");
    } finally {
      setDownloadPending(false);
    }
  };

  const downloadFromPreview = async (fallbackFilename?: string) => {
    if (!previewTemplate || !tenantSlug) return;
    setPreviewDownloading(true);
    try {
      await downloadOrdersNakladnoyXlsx({
        tenantSlug,
        orderIds: ids,
        template: previewTemplate.apiTemplate as NakladnoyTemplateId,
        prefs: invoicesDownloadPrefs(previewPrefs),
        warehouseLayout: previewTemplate.warehouseLayout,
        warehouseExportOptions: previewWarehouse,
        expeditorLoadingLayout: previewTemplate.expeditorLoadingLayout,
        fallbackFilename
      });
      setFeedback(`Скачано: ${previewTemplate.label}`);
    } catch (e: unknown) {
      setFeedback(e instanceof Error ? e.message : "Не удалось скачать.");
    } finally {
      setPreviewDownloading(false);
    }
  };

  return (
    <>
      <div className="sticky top-0 z-20 flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 shadow-sm">
        <span className="text-sm font-medium tabular-nums">Выбрано: {ids.length}</span>
        <Button type="button" size="sm" className="gap-1.5" disabled={!canCopy} onClick={openDownload}>
          <Download className="h-4 w-4" />
          Скачать накладные
        </Button>
        <Button type="button" size="sm" variant="outline" className="gap-1.5" disabled={!canCopy} onClick={openPrint}>
          <Printer className="h-4 w-4" />
          Печать / просмотр
        </Button>
        <Button type="button" size="sm" variant="ghost" className="gap-1" onClick={onClear}>
          <X className="h-4 w-4" />
          Сбросить
        </Button>
        {feedback ? <span className="text-xs text-muted-foreground">{feedback}</span> : null}
      </div>

      <OrdersBulkDownloadModal
        open={downloadOpen}
        onOpenChange={setDownloadOpen}
        prefsStore={prefsStore}
        pending={downloadPending}
        errorMessage={downloadError}
        onDownload={onDownload}
      />

      {tenantSlug && previewTemplate ? (
        <OrdersNakladnoyPreviewModal
          open={previewOpen}
          onOpenChange={(open) => {
            setPreviewOpen(open);
            if (!open) setPreviewInitial(null);
          }}
          tenantSlug={tenantSlug}
          orderIds={ids}
          template={previewTemplate}
          prefs={previewPrefs}
          warehouseExportOptions={previewWarehouse}
          initialPreview={previewInitial}
          onDownload={downloadFromPreview}
          downloadPending={previewDownloading}
        />
      ) : null}
    </>
  );
}
