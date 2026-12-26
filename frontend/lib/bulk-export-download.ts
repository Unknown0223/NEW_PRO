import type { BulkExportTemplateDef } from "@/lib/bulk-export-templates";
import { buildStyledXlsxBuffer } from "@/lib/download-xlsx-styled";
import { fetchExpeditorLoadingLayoutXlsxBlob } from "@/lib/expeditor-loading-download";
import { mergeXlsxSourcesToBuffer, type XlsxSheetSource } from "@/lib/merge-xlsx-workbooks";
import {
  fetchOrdersNakladnoyXlsxBlob,
  type NakladnoyExportPrefs
} from "@/lib/order-nakladnoy";

export type BulkExportDownloadItem = {
  template: BulkExportTemplateDef;
  prefs: NakladnoyExportPrefs;
  warehouseExportOptions?: Record<string, boolean>;
};

export type RegisterSheetData = {
  headers: string[];
  rows: (string | number | boolean | null | undefined)[][];
};

/** Brauzer download nomi: har doim bitta .xlsx (eski .zip / .zip.xlsx nomlarini tuzatadi). */
export function normalizeBulkDownloadFilename(filename: string): string {
  const name = filename.trim() || "file.xlsx";
  const lower = name.toLowerCase();
  if (lower.endsWith(".zip.xlsx")) return `${name.slice(0, -9)}.xlsx`;
  if (lower.endsWith(".zip")) return `${name.slice(0, -4)}.xlsx`;
  if (lower.endsWith(".xlsx")) return name;
  return `${name}.xlsx`;
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const out = normalizeBulkDownloadFilename(filename);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = out;
  a.rel = "noopener";
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  window.setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 2500);
}

async function fetchTemplateBlob(
  tenantSlug: string,
  orderIds: number[],
  item: BulkExportDownloadItem
): Promise<Blob> {
  const { template, prefs, warehouseExportOptions } = item;
  if (template.downloadKind === "register") {
    throw new Error("Шаблоны реестра передаются через registerSheet.");
  }
  if (!template.apiTemplate) {
    throw new Error(`Шаблон не загружается: ${template.label}`);
  }
  if (template.expeditorLoadingLayout) {
    const { blob } = await fetchExpeditorLoadingLayoutXlsxBlob({
      tenantSlug,
      orderIds,
      layout: template.expeditorLoadingLayout,
      prefs,
      fallbackFilename: `${template.label}.xlsx`
    });
    return blob;
  }
  const { blob } = await fetchOrdersNakladnoyXlsxBlob({
    tenantSlug,
    orderIds,
    template: template.apiTemplate,
    prefs,
    format: "xlsx",
    warehouseLayout: template.warehouseLayout,
    expeditorLoadingLayout: template.expeditorLoadingLayout,
    warehouseExportOptions,
    fallbackFilename: `${template.label}.xlsx`
  });
  return blob;
}

export async function downloadBulkExportSelection(args: {
  tenantSlug: string;
  orderIds: number[];
  items: BulkExportDownloadItem[];
  registerSheet?: RegisterSheetData;
  onProgress?: (done: number, total: number, label: string) => void;
}): Promise<void> {
  const { tenantSlug, orderIds, items, registerSheet, onProgress } = args;
  if (items.length === 0) {
    throw new Error("Не выбран ни один шаблон.");
  }

  const sources: XlsxSheetSource[] = [];
  const total = items.length;

  for (let i = 0; i < items.length; i++) {
    const item = items[i]!;
    onProgress?.(i, total, item.template.label);

    if (item.template.downloadKind === "register") {
      if (!registerSheet) {
        throw new Error("Нет данных для реестра.");
      }
      const buffer = await buildStyledXlsxBuffer("Реестр", registerSheet.headers, registerSheet.rows);
      sources.push({
        label: item.template.label,
        templateId: item.template.id,
        category: item.template.category,
        separateSheets: item.prefs.separateSheets,
        groupBy: item.prefs.groupBy,
        data: buffer
      });
      continue;
    }

    const blob = await fetchTemplateBlob(tenantSlug, orderIds, item);
    sources.push({
      label: item.template.label,
      templateId: item.template.id,
      category: item.template.category,
      separateSheets: item.prefs.separateSheets,
      groupBy: item.prefs.groupBy,
      data: blob
    });
  }

  onProgress?.(total, total, "");

  const day = new Date().toISOString().slice(0, 10);
  const outName = `zagruzka_${day}.xlsx`;

  if (sources.length === 1) {
    const only = sources[0]!;
    if (only.data instanceof Blob) {
      triggerBlobDownload(only.data, outName);
      return;
    }
    const bytes =
      only.data instanceof ArrayBuffer
        ? new Uint8Array(only.data)
        : (() => {
            const copy = new Uint8Array(only.data.byteLength);
            copy.set(new Uint8Array(only.data.buffer, only.data.byteOffset, only.data.byteLength));
            return copy;
          })();
    triggerBlobDownload(
      new Blob([bytes as BlobPart], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      }),
      outName
    );
    return;
  }

  const merged = await mergeXlsxSourcesToBuffer(sources);
  triggerBlobDownload(
    new Blob([merged], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    }),
    outName
  );
}
