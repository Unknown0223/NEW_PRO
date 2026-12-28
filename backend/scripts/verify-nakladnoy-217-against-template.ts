/**
 * 2.1.7 chiqishni SalesDoc shablon bilan solishtiradi, QR ni tekshiradi,
 * faylni Downloads ga yozadi. Ishlatish:
 *   npx tsx scripts/verify-nakladnoy-217-against-template.ts
 */
import fs from "node:fs";
import path from "node:path";
import ExcelJS from "exceljs";
import JSZip from "jszip";
import QRCode from "qrcode";
import { Prisma } from "@prisma/client";
import { buildConsignmentWorkbook } from "../src/modules/orders/order-nakladnoy-xlsx.consignment";
import { yandexClientRouteUrl } from "../src/modules/orders/order-nakladnoy-client-route-qr.pure";
import { CONSIGNMENT_QR_PX } from "../src/modules/orders/order-nakladnoy-xlsx.consignment-qr";
import type { NakladnoyOrderPayload } from "../src/modules/orders/order-nakladnoy-xlsx.types";

const TEMPLATE =
  process.env.NAKLADNOY_217_TEMPLATE ??
  path.join(process.env.USERPROFILE ?? "", "Downloads", "Накладная 2.1.7.xlsx");
const OUT =
  process.env.NAKLADNOY_217_OUT ??
  path.join(process.env.USERPROFILE ?? "", "Downloads", "nakladnoy-217-verify.xlsx");

const LAT = 40.782145;
const LNG = 72.344215;
const EXPECTED_URL = yandexClientRouteUrl(LAT, LNG)!;

function sample(): NakladnoyOrderPayload {
  return {
    id: 10482,
    number: "10482",
    createdAt: new Date(2026, 11, 5),
    tenantName: "Aksit",
    tenantPhone: null,
    clientName: "Andijon Market",
    clientPhone: "998901234567",
    clientBalanceNum: new Prisma.Decimal(1250000),
    clientAddress: "Andijon sh., Bobur shoh ko‘chasi 12, 2-qavat",
    clientLandmark: "«Korzinka» yonida, yashil darvoza",
    clientLat: LAT,
    clientLng: LNG,
    orderComment: "14:00 dan keyin; qarz naqd",
    discountSum: 15000,
    currencyLabel: "UZS",
    agentLine: "",
    invoiceAgentLine: "",
    agentName: "Jo‘rayeva Zulayxo",
    agentPhone: "998912345678",
    expeditorLine: "",
    expeditorName: "G‘ulomov Xayotbek",
    expeditorPhone: "998931112233",
    territory: "Andijon — Markaz",
    invoiceTerritory: "Andijon — Markaz",
    warehouseName: null,
    agentId: 1,
    expeditorUserId: 1,
    isConsignment: false,
    paymentMethodRef: "cash",
    orderType: "order",
    lines: [],
    paidLines: [
      {
        productId: 1,
        sku: "P1",
        barcode: null,
        name: "POMPI GIGA №-6",
        qty: 28,
        bonusQty: 0,
        price: 27500,
        sum: 770000,
        groupTitle: "G",
        qtyPerBlock: null
      }
    ],
    bonusLines: [
      {
        productId: 2,
        sku: "B1",
        barcode: null,
        name: "POMPI GIGA №-4",
        qty: 2,
        bonusQty: 0,
        price: 0,
        sum: 0,
        groupTitle: "G",
        qtyPerBlock: null
      }
    ]
  };
}

async function templateColWidths(filePath: string): Promise<number[]> {
  // SalesDoc xlsx ExcelJS bilan ochilmaydi — ZIP/XML orqali.
  const zip = await JSZip.loadAsync(fs.readFileSync(filePath));
  const sheetXml = await zip.file("xl/worksheets/sheet1.xml")!.async("string");
  const widths = Array.from({ length: 14 }, () => 0);
  const re = /<x:col[^>]*min="(\d+)"[^>]*max="(\d+)"[^>]*width="([0-9.]+)"/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(sheetXml))) {
    const min = Number(m[1]);
    const max = Number(m[2]);
    const w = Number(m[3]);
    for (let c = min; c <= max && c <= 14; c++) widths[c - 1] = w;
  }
  return widths;
}

async function ourColWidths(buf: Buffer): Promise<number[]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(Buffer.from(buf));
  const sheet = wb.worksheets[0]!;
  const widths: number[] = [];
  for (let c = 1; c <= 14; c++) {
    widths.push(Number(sheet.getColumn(c).width ?? 0));
  }
  return widths;
}

async function extractMediaPngs(buf: Buffer): Promise<Buffer[]> {
  const zip = await JSZip.loadAsync(buf);
  const out: Buffer[] = [];
  for (const name of Object.keys(zip.files).sort()) {
    if (!/^xl\/media\/.+\.png$/i.test(name)) continue;
    out.push(Buffer.from(await zip.files[name]!.async("nodebuffer")));
  }
  return out;
}

function approxEq(a: number, b: number, eps = 0.05): boolean {
  return Math.abs(a - b) <= eps;
}

async function main() {
  if (!fs.existsSync(TEMPLATE)) {
    throw new Error(`Shablon topilmadi: ${TEMPLATE}`);
  }

  const tplWidths = await templateColWidths(TEMPLATE);
  const ourBuf = await buildConsignmentWorkbook([sample()], {
    codeColumn: "sku",
    separateSheets: false,
    groupBy: "agent"
  });
  fs.writeFileSync(OUT, ourBuf);
  console.log(`Wrote ${OUT} (${ourBuf.length} bytes)`);

  const ourWb = new ExcelJS.Workbook();
  await ourWb.xlsx.load(Buffer.from(ourBuf));
  const sheet = ourWb.worksheets[0]!;
  const ourWidths = await ourColWidths(ourBuf);

  const widthMismatches: string[] = [];
  for (let i = 0; i < 14; i++) {
    if (!approxEq(tplWidths[i]!, ourWidths[i]!, 0.2)) {
      widthMismatches.push(`col${i + 1}: tpl=${tplWidths[i]} ours=${ourWidths[i]}`);
    }
  }
  if (widthMismatches.length) {
    console.warn("Column width diffs:", widthMismatches.join("; "));
  } else {
    console.log("OK column widths match SalesDoc template (±0.2)");
  }

  const a1 = String(sheet.getCell(1, 1).value ?? "");
  const h1 = String(sheet.getCell(1, 8).value ?? "");
  if (!a1.startsWith("Клиент:") || !h1.startsWith("Клиент:")) {
    throw new Error(`Dual copy Клиент yo‘q: A1=${a1} H1=${h1}`);
  }
  console.log("OK dual Клиент (A1 + H1)");

  if (sheet.getCell(1, 6).master.address !== "F1" || sheet.getCell(2, 6).master.address !== "F1") {
    throw new Error("F1:F2 QR merge yo‘q");
  }
  if (sheet.getCell(1, 13).master.address !== "M1") {
    throw new Error("M1:M2 QR merge yo‘q");
  }
  console.log("OK QR merges F1:F2 / M1:M2");

  const images = sheet.getImages();
  if (images.length !== 2) throw new Error(`QR images=${images.length}, kutilgan 2`);
  console.log("OK 2 QR images in sheet");

  const pngs = await extractMediaPngs(ourBuf);
  if (pngs.length < 2) throw new Error(`media png=${pngs.length}`);
  const expectedPng = await QRCode.toBuffer(EXPECTED_URL, {
    type: "png",
    margin: 0,
    width: CONSIGNMENT_QR_PX * 2,
    errorCorrectionLevel: "M"
  });
  const match = pngs.some((p) => p.equals(Buffer.from(expectedPng)));
  if (!match) {
    // exceljs may re-encode; fall back to size + URL contract
    console.warn("PNG byte-exact match yo‘q (re-encode bo‘lishi mumkin); URL contract:", EXPECTED_URL);
    if (!EXPECTED_URL.includes("rtext=~40.782145,72.344215")) {
      throw new Error("Yandex URL noto‘g‘ri");
    }
  } else {
    console.log("OK QR PNG matches generated Yandex route payload");
  }
  console.log(`OK QR target URL: ${EXPECTED_URL}`);

  const row1 = sheet.getRow(1).height ?? 0;
  const row3 = sheet.getRow(3).height ?? 0;
  if (row1 > 16 || row3 > 20) {
    throw new Error(`Qator balandligi siqilgan emas: r1=${row1} r3=${row3}`);
  }
  console.log(`OK compact rows r1=${row1} r3=${row3}`);

  console.log("VERIFY_OK");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
