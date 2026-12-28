"use client";

import { OrdersNakladnoyPreviewModal } from "@/components/orders/orders-list/orders-nakladnoy-preview-modal";
import { Button } from "@/components/ui/button";
import {
  loadBulkExportPrefsStore,
  resolveNakladnoyPrefsForDownload,
  resolveWarehouseExportApiBody
} from "@/lib/bulk-export-template-prefs";
import type { BulkExportTemplateDef } from "@/lib/bulk-export-templates";
import { invoicesDownloadPrefs } from "@/lib/invoices-nakladnoy-prefs";
import { pickInvoicesPreviewTemplate } from "@/lib/invoices-nakladnoy-templates";
import {
  downloadOrdersNakladnoyXlsx,
  loadNakladnoyExportPrefs,
  type NakladnoyExportPrefs,
  type NakladnoyTemplateId
} from "@/lib/order-nakladnoy";
import { usePermissions } from "@/lib/use-permissions";
import { Download, Printer } from "lucide-react";
import { useState } from "react";

type Props = {
  tenantSlug: string;
  orderId: number;
};

/** Заявка detal — bitta zakaz uchun 2.1.7 preview/download. */
export function OrderDetailNakladnoyActions({ tenantSlug, orderId }: Props) {
  const { has } = usePermissions();
  const canCopy = has("orders.zakaz.copy");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [template, setTemplate] = useState<BulkExportTemplateDef | null>(null);
  const [prefs, setPrefs] = useState<NakladnoyExportPrefs>(
    invoicesDownloadPrefs(loadNakladnoyExportPrefs())
  );
  const [warehouseOpts, setWarehouseOpts] = useState<
    ReturnType<typeof resolveWarehouseExportApiBody>
  >(undefined);
  const [downloading, setDownloading] = useState(false);

  if (!canCopy || orderId < 1) return null;

  const openPreview = () => {
    const store = loadBulkExportPrefsStore();
    const t = pickInvoicesPreviewTemplate(store);
    if (!t) {
      setFeedback("Нет шаблона накладной (включите 2.1.7 в настройках загрузки).");
      return;
    }
    const base = invoicesDownloadPrefs(loadNakladnoyExportPrefs());
    setTemplate(t);
    setPrefs(invoicesDownloadPrefs(resolveNakladnoyPrefsForDownload(store, t, base)));
    setWarehouseOpts(resolveWarehouseExportApiBody(store, t));
    setPreviewOpen(true);
    setFeedback(null);
  };

  const downloadXlsx = async () => {
    const store = loadBulkExportPrefsStore();
    const t = pickInvoicesPreviewTemplate(store);
    if (!t?.apiTemplate) {
      setFeedback("Нет шаблона накладной.");
      return;
    }
    const base = invoicesDownloadPrefs(loadNakladnoyExportPrefs());
    setDownloading(true);
    setFeedback(null);
    try {
      await downloadOrdersNakladnoyXlsx({
        tenantSlug,
        orderIds: [orderId],
        template: t.apiTemplate as NakladnoyTemplateId,
        prefs: invoicesDownloadPrefs(resolveNakladnoyPrefsForDownload(store, t, base)),
        warehouseLayout: t.warehouseLayout,
        warehouseExportOptions: resolveWarehouseExportApiBody(store, t),
        expeditorLoadingLayout: t.expeditorLoadingLayout
      });
      setFeedback("Накладная скачана");
    } catch (e: unknown) {
      setFeedback(e instanceof Error ? e.message : "Не удалось скачать");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-10 gap-2"
        disabled={downloading}
        onClick={() => void downloadXlsx()}
      >
        <Download className="size-4" />
        Excel 2.1.7
      </Button>
      <Button type="button" variant="outline" size="sm" className="h-10 gap-2" onClick={openPreview}>
        <Printer className="size-4" />
        Печать накладной
      </Button>
      {feedback ? <span className="text-xs text-muted-foreground">{feedback}</span> : null}
      {template ? (
        <OrdersNakladnoyPreviewModal
          open={previewOpen}
          onOpenChange={setPreviewOpen}
          tenantSlug={tenantSlug}
          orderIds={[orderId]}
          template={template}
          prefs={prefs}
          warehouseExportOptions={warehouseOpts}
          onDownload={async (fallbackFilename) => {
            setDownloading(true);
            try {
              await downloadOrdersNakladnoyXlsx({
                tenantSlug,
                orderIds: [orderId],
                template: template.apiTemplate as NakladnoyTemplateId,
                prefs,
                warehouseLayout: template.warehouseLayout,
                warehouseExportOptions: warehouseOpts,
                expeditorLoadingLayout: template.expeditorLoadingLayout,
                fallbackFilename
              });
            } finally {
              setDownloading(false);
            }
          }}
          downloadPending={downloading}
        />
      ) : null}
    </>
  );
}
