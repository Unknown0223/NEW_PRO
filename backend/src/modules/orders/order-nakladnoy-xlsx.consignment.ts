import ExcelJS from "exceljs";
import type { NakladnoyBuildOptions, NakladnoyOrderPayload } from "./order-nakladnoy-xlsx.types";
import { repairWorkbookBeforeWrite } from "./warehouse-templates/warehouse-template-repair";
import { patchWarehouseXlsxBuffer } from "./warehouse-templates/warehouse-template-zip-patch";
import { applyBorderRange } from "./order-nakladnoy-xlsx.format";
import {
  writeConsignmentColHeaders,
  writeConsignmentProductRow,
  writeConsignmentTotalRow
} from "./order-nakladnoy-xlsx.consignment-rows";
import {
  numberedSheetName,
  splitOrdersIntoSheetGroups,
  uniqueSheetName
} from "./warehouse-templates/nakladnoy-sheet-groups";
import {
  consignment217AddressLine,
  consignment217BalanceLine,
  consignment217BonusTitle,
  consignment217ClientLine,
  consignment217CommentLine,
  consignment217DateLine,
  consignment217DiscountLine,
  consignment217LandmarkLine,
  consignment217MoneyWithPay,
  consignment217OrderTitle,
  consignment217PaymentLabel,
  consignment217PersonBlock,
  consignment217SheetName,
  consignment217SignAccepted,
  consignment217SignReleased,
  consignment217TerritoryLine,
  consignment217TotalBonusLabel,
  consignment217TotalGoodsLabel,
  consignment217TotalGrandLabel
} from "./order-nakladnoy-xlsx.consignment-217";
import {
  nakladnoyPageCapacityPt,
  nakladnoyPrintScalePercent,
  packNakladnoyBlocksIntoPages
} from "./order-nakladnoy-page-pack";
import { yandexClientRouteUrl } from "./order-nakladnoy-client-route-qr.pure";
import {
  addConsignmentClientRouteQr,
  CONSIGNMENT_QR_ROW_SPAN,
  reserveConsignmentQrColumn
} from "./order-nakladnoy-xlsx.consignment-qr";

/** Namunadagi ixcham qator (~12–13 pt). */
const ROW_PT = 13;
const FULL_LINE_CHARS = 56;
const FULL_LINE_CHARS_NARROW = 46;

function wrappedLineCount(value: string, charsPerLine: number): number {
  return value
    .split("\n")
    .reduce((n, part) => n + Math.max(1, Math.ceil(part.trim().length / charsPerLine)), 0);
}

function writeFullLine(
  sheet: ExcelJS.Worksheet,
  r: number,
  c0: number,
  cEnd: number,
  value: string,
  opts?: {
    bold?: boolean;
    size?: number;
    align?: ExcelJS.Alignment["horizontal"];
    charsPerLine?: number;
    singleLine?: boolean;
  }
) {
  sheet.mergeCells(r, c0, r, cEnd);
  const cell = sheet.getCell(r, c0);
  cell.value = value;
  cell.font = { bold: opts?.bold ?? true, size: opts?.size ?? 9 };
  cell.alignment = {
    vertical: "middle",
    horizontal: opts?.align ?? "left",
    wrapText: !opts?.singleLine,
    shrinkToFit: opts?.singleLine === true
  };
  applyBorderRange(sheet, r, c0, r, cEnd);
  if (opts?.singleLine) {
    sheet.getRow(r).height = ROW_PT;
    return;
  }
  const cpl = opts?.charsPerLine ?? FULL_LINE_CHARS;
  const lineCount = Math.min(3, wrappedLineCount(value, cpl));
  sheet.getRow(r).height = Math.max(ROW_PT, 11 * lineCount + 1);
}

type ConsignmentBlockResult = { endRow: number; qrTopRow: number; qrCol: number };

function writeConsignmentBlock(
  sheet: ExcelJS.Worksheet,
  startRow: number,
  startCol: number,
  order: NakladnoyOrderPayload,
  printAt: Date
): ConsignmentBlockResult {
  const c0 = startCol;
  let r = startRow;
  const cEnd = startCol + 5;
  const textEnd = cEnd - 1;
  const qrCol = cEnd;
  const pay = consignment217PaymentLabel(order.paymentMethodRef);
  const cons = order.isConsignment === true;
  const bal =
    order.clientBalanceNum != null ? Number(order.clientBalanceNum.toString()) : 0;

  const headerLines: string[] = [
    consignment217ClientLine(order.clientName, order.clientPhone),
    consignment217BalanceLine(bal)
  ];
  for (const v of [
    consignment217AddressLine(order.clientAddress),
    consignment217LandmarkLine(order.clientLandmark),
    consignment217PersonBlock("Агент", order.agentName, order.agentPhone),
    consignment217PersonBlock("Экспедитор", order.expeditorName, order.expeditorPhone),
    consignment217TerritoryLine(order.invoiceTerritory || order.territory),
    consignment217DiscountLine(order.discountSum),
    consignment217CommentLine(order.orderComment)
  ]) {
    const t = v?.trim();
    if (t) headerLines.push(t);
  }
  headerLines.push(consignment217DateLine(printAt));

  const hasQr = yandexClientRouteUrl(order.clientLat, order.clientLng) != null;
  const qrTopRow = r;
  if (hasQr) {
    for (let i = 0; i < CONSIGNMENT_QR_ROW_SPAN; i++) {
      const line = headerLines[i];
      if (line) {
        writeFullLine(sheet, r, c0, textEnd, line, {
          charsPerLine: FULL_LINE_CHARS_NARROW,
          singleLine: true
        });
      } else {
        applyBorderRange(sheet, r, c0, r, textEnd);
        sheet.getRow(r).height = ROW_PT;
      }
      r++;
    }
    reserveConsignmentQrColumn(sheet, qrTopRow, qrCol);
    for (let i = CONSIGNMENT_QR_ROW_SPAN; i < headerLines.length; i++) {
      writeFullLine(sheet, r++, c0, cEnd, headerLines[i]!, { singleLine: true });
    }
  } else {
    for (const line of headerLines) {
      writeFullLine(sheet, r++, c0, cEnd, line, { singleLine: true });
    }
  }

  writeFullLine(sheet, r++, c0, cEnd, consignment217OrderTitle(order.number, cons), {
    size: 10
  });
  writeConsignmentColHeaders(sheet, r++, c0, cEnd);

  let n = 1;
  let goodsQty = 0;
  let goodsSum = 0;
  for (const ln of order.paidLines) {
    writeConsignmentProductRow(sheet, r++, c0, cEnd, n++, ln);
    goodsQty += ln.qty;
    goodsSum += ln.sum;
  }

  writeFullLine(sheet, r++, c0, cEnd, consignment217BonusTitle(order.number, cons), {
    size: 10
  });
  writeConsignmentColHeaders(sheet, r++, c0, cEnd);

  let bn = 1;
  let bonusQty = 0;
  let bonusSum = 0;
  for (const ln of order.bonusLines) {
    writeConsignmentProductRow(sheet, r++, c0, cEnd, bn++, ln);
    bonusQty += ln.qty;
    bonusSum += ln.sum;
  }

  writeConsignmentTotalRow(
    sheet,
    r++,
    c0,
    cEnd,
    consignment217TotalGoodsLabel(),
    goodsQty,
    goodsQty,
    consignment217MoneyWithPay(goodsSum, pay)
  );
  writeConsignmentTotalRow(
    sheet,
    r++,
    c0,
    cEnd,
    consignment217TotalBonusLabel(),
    bonusQty,
    bonusQty,
    consignment217MoneyWithPay(bonusSum, pay)
  );
  writeConsignmentTotalRow(
    sheet,
    r++,
    c0,
    cEnd,
    consignment217TotalGrandLabel(),
    goodsQty + bonusQty,
    goodsQty + bonusQty,
    consignment217MoneyWithPay(goodsSum, pay)
  );

  sheet.mergeCells(r, c0, r, c0 + 2);
  sheet.getCell(r, c0).value = consignment217SignReleased();
  sheet.mergeCells(r, c0 + 3, r, cEnd);
  sheet.getCell(r, c0 + 3).value = consignment217SignAccepted();
  sheet.getCell(r, c0).font = { bold: true, size: 9 };
  sheet.getCell(r, c0 + 3).font = { bold: true, size: 9 };
  sheet.getRow(r).height = 18;
  applyBorderRange(sheet, r, c0, r, cEnd);
  r++;
  return { endRow: r, qrTopRow, qrCol };
}

const CONSIGNMENT_STACK_GAP = 2;
const CONSIGNMENT_MARGIN_IN = 0.2362;

function sumRowHeightsPt(sheet: ExcelJS.Worksheet, fromRow: number, toRowExclusive: number): number {
  let sum = 0;
  for (let r = fromRow; r < toRowExclusive; r++) {
    sum += sheet.getRow(r).height ?? ROW_PT;
  }
  return sum;
}

/** «Накладные 2.1.7»: har zakaz — chap/o‘ng 2 nusxa; zakazlar tepadan pastga. */
export async function buildConsignmentWorkbook(
  orders: NakladnoyOrderPayload[],
  options: NakladnoyBuildOptions
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "SALESDOC";
  const printAt = new Date();

  const groups = splitOrdersIntoSheetGroups(orders, options);
  const usedSheetNames = new Set<string>();

  const formColW = [2.71, 14.71, 5.21, 5.71, 8.71, 11.21];
  const allColW = [...formColW, 2.71, ...formColW, 2.71];
  const scale = nakladnoyPrintScalePercent(allColW, CONSIGNMENT_MARGIN_IN);
  const capacity = nakladnoyPageCapacityPt(scale, CONSIGNMENT_MARGIN_IN);
  const measureSheet = new ExcelJS.Workbook().addWorksheet("measure");
  let measureRow = 1;

  for (const [gi, sheetGroup] of groups.entries()) {
    const group = sheetGroup.orders;
    if (group.length === 0) continue;
    const baseName = options.separateSheets
      ? numberedSheetName(gi + 1, "217", sheetGroup.label)
      : consignment217SheetName(group[0]?.expeditorName);
    const sheet = wb.addWorksheet(uniqueSheetName(usedSheetNames, baseName), {
      views: [{ showGridLines: true }]
    });

    for (let i = 0; i < allColW.length; i++) {
      sheet.getColumn(i + 1).width = allColW[i]!;
    }
    sheet.properties.defaultRowHeight = ROW_PT;

    const heights = group.map((order) => {
      const from = measureRow;
      const measured = writeConsignmentBlock(measureSheet, from, 1, order, printAt);
      measureRow = measured.endRow;
      return sumRowHeightsPt(measureSheet, from, measured.endRow);
    });
    const pages = packNakladnoyBlocksIntoPages({
      heights,
      capacity,
      gap: CONSIGNMENT_STACK_GAP * ROW_PT
    });

    let row = 1;
    const qrJobs: Array<Promise<void>> = [];
    pages.forEach((page, pi) => {
      page.forEach((idx, k) => {
        const order = group[idx]!;
        const left = writeConsignmentBlock(sheet, row, 1, order, printAt);
        const right = writeConsignmentBlock(sheet, row, 8, order, printAt);
        qrJobs.push(
          addConsignmentClientRouteQr(wb, sheet, order, left.qrTopRow, left.qrCol),
          addConsignmentClientRouteQr(wb, sheet, order, right.qrTopRow, right.qrCol)
        );
        row = Math.max(left.endRow, right.endRow);
        if (k < page.length - 1) row += CONSIGNMENT_STACK_GAP;
      });
      if (pi < pages.length - 1) sheet.getRow(row - 1).addPageBreak();
    });
    await Promise.all(qrJobs);

    sheet.pageSetup = {
      paperSize: 9,
      orientation: "portrait",
      margins: {
        left: CONSIGNMENT_MARGIN_IN,
        right: CONSIGNMENT_MARGIN_IN,
        top: CONSIGNMENT_MARGIN_IN,
        bottom: CONSIGNMENT_MARGIN_IN,
        header: 0,
        footer: 0
      },
      scale,
      fitToPage: false
    };
  }

  repairWorkbookBeforeWrite(wb);
  const raw = await wb.xlsx.writeBuffer({
    useStyles: true,
    useSharedStrings: true
  });
  return patchWarehouseXlsxBuffer(Buffer.from(raw));
}
