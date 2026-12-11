import PDFDocument from "pdfkit";
import QRCode from "qrcode";
import type { NakladnoyOrderPayload } from "./order-nakladnoy-xlsx";
import { yandexClientRouteUrl } from "./order-nakladnoy-client-route-qr.pure";

type NakladnoyTemplateId = "nakladnoy_warehouse" | "nakladnoy_expeditor";

type PdfFormat = "a4";

const PDF_QR_SIZE = 56;

function money(n: number): string {
  return new Intl.NumberFormat("ru-RU", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  }).format(n);
}

function dateTime(v: Date): string {
  const dd = String(v.getDate()).padStart(2, "0");
  const mm = String(v.getMonth() + 1).padStart(2, "0");
  const yyyy = v.getFullYear();
  const hh = String(v.getHours()).padStart(2, "0");
  const mi = String(v.getMinutes()).padStart(2, "0");
  return `${dd}.${mm}.${yyyy} ${hh}:${mi}`;
}

function tableHeader(doc: PDFKit.PDFDocument, y: number): number {
  doc
    .font("Helvetica-Bold")
    .fontSize(9)
    .text("№", 36, y, { width: 18 })
    .text("Kod", 58, y, { width: 70 })
    .text("Nomi", 132, y, { width: 240 })
    .text("Miqdor", 376, y, { width: 58, align: "right" })
    .text("Narx", 438, y, { width: 62, align: "right" })
    .text("Summa", 504, y, { width: 62, align: "right" });
  return y + 14;
}

function ensureSpace(doc: PDFKit.PDFDocument, y: number, need = 20): number {
  if (y + need <= 790) return y;
  doc.addPage();
  return 48;
}

async function renderOrderBlock(
  doc: PDFKit.PDFDocument,
  order: NakladnoyOrderPayload,
  template: NakladnoyTemplateId,
  startY: number
): Promise<number> {
  let y = startY;
  y = ensureSpace(doc, y, 88);
  const title =
    template === "nakladnoy_warehouse"
      ? "Загруз зав.склада 5.1.8 (PDF)"
      : "Накладные 2.1.7 (PDF)";

  const routeUrl =
    template === "nakladnoy_expeditor"
      ? yandexClientRouteUrl(order.clientLat, order.clientLng)
      : null;
  const qrPng = routeUrl
    ? await QRCode.toBuffer(routeUrl, {
        type: "png",
        margin: 0,
        width: 128,
        errorCorrectionLevel: "M"
      })
    : null;
  const textRight = qrPng ? 566 - PDF_QR_SIZE - 10 : 566;
  const textW = textRight - 36;

  if (qrPng) {
    doc.image(Buffer.from(qrPng), textRight + 4, y, {
      width: PDF_QR_SIZE,
      height: PDF_QR_SIZE
    });
  }

  doc
    .font("Helvetica-Bold")
    .fontSize(12)
    .text(`${title} — Zakaz #${order.number}`, 36, y, { width: textW });
  y += 16;

  doc
    .font("Helvetica")
    .fontSize(9)
    .text(`Sana: ${dateTime(order.createdAt)}`, 36, y)
    .text(`Mijoz: ${order.clientName}`, 196, y, {
      width: Math.max(80, textRight - 196)
    });
  if (order.territory?.trim() && order.territory.trim() !== "—" && !qrPng) {
    doc.text(`Hudud: ${order.territory}`, 460, y, { width: 106, align: "right" });
  }
  y += 13;

  if (order.agentName?.trim() || order.agentLine?.trim()) {
    const agentTxt = order.agentName?.trim()
      ? `Agent: ${order.agentName}${order.agentPhone?.trim() ? ` ${order.agentPhone.trim()}` : ""}`
      : `Agent: ${order.agentLine}`;
    doc.text(agentTxt, 36, y, { width: Math.min(340, textW) });
  }
  if (
    !qrPng &&
    (order.expeditorName?.trim() || (order.expeditorLine?.trim() && order.expeditorLine !== "—"))
  ) {
    const exTxt = order.expeditorName?.trim()
      ? `Ekspeditor: ${order.expeditorName}`
      : `Ekspeditor: ${order.expeditorLine}`;
    doc.text(exTxt, 380, y, { width: 186, align: "right" });
  }
  y += 13;

  if (qrPng && (order.expeditorName?.trim() || order.expeditorLine?.trim())) {
    const exTxt = order.expeditorName?.trim()
      ? `Ekspeditor: ${order.expeditorName}`
      : `Ekspeditor: ${order.expeditorLine}`;
    if (exTxt && order.expeditorLine !== "—") {
      doc.text(exTxt, 36, y, { width: textW });
      y += 13;
    }
  }

  if (order.territory?.trim() && order.territory.trim() !== "—" && qrPng) {
    doc.text(`Hudud: ${order.territory}`, 36, y, { width: textW });
    y += 13;
  }

  if (order.clientAddress?.trim() && order.clientAddress.trim() !== "—") {
    const addrH = doc.heightOfString(`Manzil: ${order.clientAddress}`, { width: textW });
    doc.text(`Manzil: ${order.clientAddress}`, 36, y, { width: textW });
    y += Math.min(36, Math.max(13, addrH + 2));
  }
  if (order.clientLandmark?.trim()) {
    const h = doc.heightOfString(`Orientir: ${order.clientLandmark}`, { width: textW });
    doc.text(`Orientir: ${order.clientLandmark}`, 36, y, { width: textW });
    y += Math.min(36, Math.max(13, h + 2));
  }
  if (order.discountSum > 0) {
    doc.text(`Skidka: ${money(order.discountSum)} UZS`, 36, y, { width: textW });
    y += 13;
  }
  if (order.orderComment?.trim()) {
    const h = doc.heightOfString(`Izoh: ${order.orderComment}`, { width: textW });
    doc.text(`Izoh: ${order.orderComment}`, 36, y, { width: textW });
    y += Math.min(36, Math.max(13, h + 2));
  }
  if (qrPng) {
    y = Math.max(y, startY + PDF_QR_SIZE + 6);
  }
  y += 3;

  y = tableHeader(doc, y);

  let idx = 1;
  let totalQty = 0;
  let totalSum = 0;
  for (const ln of order.lines) {
    y = ensureSpace(doc, y, 16);
    const qty = ln.qty + ln.bonusQty;
    const lineSum = ln.sum;
    totalQty += qty;
    totalSum += lineSum;
    doc
      .font("Helvetica")
      .fontSize(9)
      .text(String(idx++), 36, y, { width: 18 })
      .text(ln.sku, 58, y, { width: 70 })
      .text(ln.name, 132, y, { width: 240 })
      .text(money(qty), 376, y, { width: 58, align: "right" })
      .text(money(ln.price), 438, y, { width: 62, align: "right" })
      .text(money(lineSum), 504, y, { width: 62, align: "right" });
    y += 14;
  }

  y = ensureSpace(doc, y, 24);
  doc
    .font("Helvetica-Bold")
    .fontSize(9)
    .text("Jami:", 300, y, { width: 70, align: "right" })
    .text(money(totalQty), 376, y, { width: 58, align: "right" })
    .text("", 438, y, { width: 62, align: "right" })
    .text(money(totalSum), 504, y, { width: 62, align: "right" });
  y += 22;

  doc
    .font("Helvetica")
    .fontSize(8)
    .fillColor("#666666")
    .text("Imzo: ____________________", 36, y)
    .text("Qabul qildi: ____________________", 380, y, { width: 186, align: "right" })
    .fillColor("black");
  y += 20;
  doc
    .moveTo(36, y)
    .lineTo(566, y)
    .lineWidth(0.7)
    .strokeColor("#d0d0d0")
    .stroke()
    .strokeColor("black");
  return y + 12;
}

export async function buildNakladnoyPdf(
  template: NakladnoyTemplateId,
  orders: NakladnoyOrderPayload[],
  pageFormat: PdfFormat = "a4"
): Promise<Buffer> {
  const doc = new PDFDocument({
    size: pageFormat.toUpperCase(),
    margin: 32,
    compress: true
  });
  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));

  let y = 42;
  for (let i = 0; i < orders.length; i++) {
    y = await renderOrderBlock(doc, orders[i]!, template, y);
    if (i < orders.length - 1 && y > 760) {
      doc.addPage();
      y = 42;
    }
  }

  doc.end();
  await new Promise<void>((resolve, reject) => {
    doc.on("end", () => resolve());
    doc.on("error", reject);
  });
  return Buffer.concat(chunks);
}
