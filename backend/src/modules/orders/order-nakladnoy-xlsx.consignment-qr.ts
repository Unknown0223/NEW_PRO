import ExcelJS from "exceljs";
import QRCode from "qrcode";
import type { NakladnoyOrderPayload } from "./order-nakladnoy-xlsx.types";
import { yandexClientRouteUrl } from "./order-nakladnoy-client-route-qr.pure";
import { applyBorderRange } from "./order-nakladnoy-xlsx.format";

/** Namunadagi kabi: QR faqat Клиент + Баланс yonida (2 qator). */
export const CONSIGNMENT_QR_ROW_SPAN = 2;
/** Excelda ~54 px QR. */
export const CONSIGNMENT_QR_PX = 54;

export async function addConsignmentClientRouteQr(
  wb: ExcelJS.Workbook,
  sheet: ExcelJS.Worksheet,
  order: NakladnoyOrderPayload,
  qrTopRow: number,
  qrCol: number
): Promise<void> {
  const url = yandexClientRouteUrl(order.clientLat, order.clientLng);
  if (!url) return;
  const png = await QRCode.toBuffer(url, {
    type: "png",
    margin: 0,
    width: CONSIGNMENT_QR_PX * 2,
    errorCorrectionLevel: "M"
  });
  const imageId = wb.addImage({
    base64: Buffer.from(png).toString("base64"),
    extension: "png"
  });
  sheet.addImage(imageId, {
    tl: { col: qrCol - 1, row: qrTopRow - 1 },
    ext: { width: CONSIGNMENT_QR_PX, height: CONSIGNMENT_QR_PX }
  });
}

/** F1:F2 / M1:M2 — QR joyi; matn A:E / H:L. Pastida «Yandex» yozuvi (namuna). */
export function reserveConsignmentQrColumn(
  sheet: ExcelJS.Worksheet,
  qrTopRow: number,
  qrCol: number
): void {
  sheet.mergeCells(qrTopRow, qrCol, qrTopRow + CONSIGNMENT_QR_ROW_SPAN - 1, qrCol);
  const cell = sheet.getCell(qrTopRow, qrCol);
  cell.value = "Yandex";
  cell.font = { size: 6, bold: true, color: { argb: "FF5A6570" } };
  cell.alignment = { vertical: "bottom", horizontal: "center", wrapText: false };
  applyBorderRange(sheet, qrTopRow, qrCol, qrTopRow + CONSIGNMENT_QR_ROW_SPAN - 1, qrCol);
}
