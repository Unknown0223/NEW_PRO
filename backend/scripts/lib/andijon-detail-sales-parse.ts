/** Excel → struktura (sof parse, DB yo‘q). */
import XLSX from "xlsx";
import {
  bareSalesDocClientCode,
  excelCell,
  mapDetailOrderStatus,
  mapDetailOrderType,
  mapDetailPriceType,
  paymentTypeFromExcel,
  resolveDetailOrderAt,
  resolveDetailPaymentAt
} from "./andijon-detail-sales.pure";
import {
  matchDetailDealer,
  stripLegacyFilialDocPrefix,
  withBranchDocPrefix
} from "./salesdoc-branch-doc-prefix.pure";

export type DetailLine = {
  orderNumber: string;
  clientCodeRaw: string;
  clientBare: string;
  clientName: string;
  productSellCode: string;
  agentCode: string;
  expeditorName: string;
  orderType: "order" | "return";
  status: string;
  priceTypeKey: string;
  priceTypeRaw: string;
  payMethodRaw: string;
  comment: string;
  createdAt: Date;
  qty: number;
  bonusQty: number;
  sum: number;
  dealer: string;
  address: string;
  region: string;
  inn: string;
  phone: string;
};

export type DetailPayment = {
  number: string;
  clientCodeRaw: string;
  clientBare: string;
  orderNumber: string | null;
  tip: string;
  paymentType: string;
  /** Excel `Способ оплаты` xom qiymat (mappingdan oldin). */
  paymentTypeRaw?: string;
  amount: number;
  agentCode: string;
  expeditorName: string;
  cashName: string;
  comment: string;
  paidAt: Date | null;
  tradeDirRaw: string;
};

export type DetailOrderAgg = {
  number: string;
  clientBare: string;
  clientCodeRaw: string;
  agentCode: string;
  expeditorName: string;
  orderType: "order" | "return";
  status: string;
  priceTypeKey: string;
  priceAbs: number;
  payMethodRaw: string;
  comment: string;
  createdAt: Date;
  totalSum: number;
  lines: Array<{
    productSellCode: string;
    qty: number;
    sum: number;
    isBonus: boolean;
    priceTypeRaw: string;
  }>;
};

function num(raw: unknown): number {
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  const t = String(raw ?? "")
    .replace(/\s/g, "")
    .replace(",", ".");
  const n = Number(t);
  return Number.isFinite(n) ? n : 0;
}

export function parseDetailSalesWorkbook(
  file: string,
  opts?: { dealer?: "andijon" | "namangan" | "qoqon" }
): {
  lines: DetailLine[];
  skippedDealer: number;
  skippedNoOrder: number;
} {
  const dealerExpected = opts?.dealer ?? "andijon";
  const wb = XLSX.readFile(file);
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    range: 1,
    defval: ""
  });
  const lines: DetailLine[] = [];
  let skippedDealer = 0;
  let skippedNoOrder = 0;
  for (const r of rows) {
    const dealer = excelCell(r["Дилер"]);
    if (!matchDetailDealer(dealer, dealerExpected)) {
      skippedDealer += 1;
      continue;
    }
    const orderTypeRaw = excelCell(r["Тип заказа"]) || "Заказ";
    if (!/^(заказ|возврат)/i.test(orderTypeRaw)) continue;
    const orderNumber = excelCell(r["ИД заявки"]);
    if (!orderNumber) {
      skippedNoOrder += 1;
      continue;
    }
    const clientCodeRaw = excelCell(r["ИД клиента"]);
    const createdAt = resolveDetailOrderAt({
      appYear: excelCell(r["Дата заявки.Год"]),
      appDay: excelCell(r["Дата заявки.День"]),
      appMonth: excelCell(r["Дата заявки.Месяц"]),
      deliveryYear: excelCell(r["Дата доставки.Год"]),
      deliveryDay: excelCell(r["Дата доставки.День"]),
      deliveryMonth: excelCell(r["Дата доставки.Месяц"]),
      shipYear: excelCell(r["Дата отгрузки.Год"]),
      shipDay: excelCell(r["Дата отгрузки.День"]),
      shipMonth: excelCell(r["Дата отгрузки.Месяц"])
    });
    const comment =
      excelCell(r["Комментарии к заказу"]) || excelCell(r["Примечания к заказу"]);
    lines.push({
      orderNumber,
      clientCodeRaw,
      clientBare: bareSalesDocClientCode(clientCodeRaw),
      clientName: excelCell(r["Клиент"]),
      productSellCode: excelCell(r["ИД Продукта"]),
      agentCode: excelCell(r["Код агента"]),
      expeditorName: excelCell(r["Экспедитор"]),
      orderType: mapDetailOrderType(orderTypeRaw),
      status: mapDetailOrderStatus(excelCell(r["Статус заказа"]) || "Доставлен"),
      priceTypeKey: mapDetailPriceType(excelCell(r["Тип цены"]) || "NAXT"),
      priceTypeRaw: excelCell(r["Тип цены"]),
      payMethodRaw: excelCell(r["Способ оплаты"]),
      comment,
      createdAt,
      qty: num(r["Количество"]),
      bonusQty: num(r["Кол-во бонусов"]),
      sum: num(r["Сумма"]),
      dealer: dealer || dealerExpected,
      address: excelCell(r["Адрес клиента"]),
      region: excelCell(r["Регион клиента"]),
      inn: excelCell(r["ИНН клиента"]),
      phone: ""
    });
  }
  return { lines, skippedDealer, skippedNoOrder };
}

/** Zakaz/to‘lov/mijoz ID lariga filial prefiksi (mahsulot sell_code tegilmaydi). */
export function prefixDetailDocIds(
  lines: DetailLine[],
  payments: DetailPayment[],
  prefix: string
): { lines: DetailLine[]; payments: DetailPayment[] } {
  const pfx = (v: string) =>
    withBranchDocPrefix(stripLegacyFilialDocPrefix(v), prefix);
  const outLines = lines.map((l) => {
    const bare = stripLegacyFilialDocPrefix(
      bareSalesDocClientCode(l.clientBare || l.clientCodeRaw)
    );
    return {
      ...l,
      orderNumber: pfx(l.orderNumber),
      clientBare: pfx(bare),
      clientCodeRaw: pfx(bare)
    };
  });
  const outPays = payments.map((p) => {
    const bare = stripLegacyFilialDocPrefix(
      bareSalesDocClientCode(p.clientBare || p.clientCodeRaw)
    );
    return {
      ...p,
      number: pfx(p.number),
      clientBare: pfx(bare),
      clientCodeRaw: pfx(bare),
      orderNumber: p.orderNumber ? pfx(p.orderNumber) : null
    };
  });
  return { lines: outLines, payments: outPays };
}

export function aggregateDetailOrders(lines: DetailLine[]): Map<string, DetailOrderAgg> {
  const orders = new Map<string, DetailOrderAgg>();
  for (const line of lines) {
    let o = orders.get(line.orderNumber);
    if (!o) {
      o = {
        number: line.orderNumber,
        clientBare: line.clientBare,
        clientCodeRaw: line.clientCodeRaw,
        agentCode: line.agentCode,
        expeditorName: line.expeditorName,
        orderType: line.orderType,
        status: line.status,
        priceTypeKey: line.priceTypeKey,
        priceAbs: 0,
        payMethodRaw: line.payMethodRaw,
        comment: line.comment,
        createdAt: line.createdAt,
        totalSum: 0,
        lines: []
      };
      orders.set(line.orderNumber, o);
    }
    if (line.agentCode) o.agentCode = line.agentCode;
    if (line.expeditorName) o.expeditorName = line.expeditorName;
    if (line.comment && !o.comment) o.comment = line.comment;
    // Ledger sanasi: yetkazish (eng kech) ustun — SD mijoz balansiga mos.
    if (line.createdAt.getTime() > o.createdAt.getTime()) o.createdAt = line.createdAt;
    if (line.orderType === "return") o.orderType = "return";
    o.status = line.status;

    const abs = Math.abs(line.sum);
    if (line.priceTypeKey && abs >= o.priceAbs) {
      o.priceTypeKey = line.priceTypeKey;
      o.priceAbs = abs;
      if (line.payMethodRaw) o.payMethodRaw = line.payMethodRaw;
    }

    // Vozvrat Excelda manfiy qty/sum — lokalda musbat saqlanadi (hujjat summasi).
    const paidQty = Math.abs(line.qty);
    const paidSum = Math.abs(line.sum);
    if (paidQty > 0) {
      o.totalSum += paidSum;
      mergeLine(o.lines, {
        productSellCode: line.productSellCode,
        qty: paidQty,
        sum: paidSum,
        isBonus: false,
        priceTypeRaw: line.priceTypeRaw
      });
    }
    const bonusQty = Math.abs(line.bonusQty);
    if (bonusQty > 0) {
      mergeLine(o.lines, {
        productSellCode: line.productSellCode,
        qty: bonusQty,
        sum: 0,
        isBonus: true,
        priceTypeRaw: line.priceTypeRaw
      });
    }
  }
  for (const o of orders.values()) {
    o.totalSum = Math.round(o.totalSum * 100) / 100;
  }
  return orders;
}

/** DB unique: order_id+product_id+is_bonus — bir xil mahsulot qatorlarini yig‘adi. */
function mergeLine(
  lines: DetailOrderAgg["lines"],
  row: DetailOrderAgg["lines"][number]
): void {
  const hit = lines.find(
    (l) => l.productSellCode === row.productSellCode && l.isBonus === row.isBonus
  );
  if (!hit) {
    lines.push(row);
    return;
  }
  hit.qty += row.qty;
  hit.sum += row.sum;
}

export function parseDetailPaymentsWorkbook(file: string): {
  payments: DetailPayment[];
  skippedNoId: number;
  skippedNonPositive: number;
} {
  const wb = XLSX.readFile(file);
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });
  const payments: DetailPayment[] = [];
  let skippedNoId = 0;
  let skippedNonPositive = 0;
  for (const r of rows) {
    const number = excelCell(r["ИД оплаты"]);
    if (!number) {
      skippedNoId += 1;
      continue;
    }
    const amount = num(r["Сумма"]);
    if (!(amount > 0)) {
      skippedNonPositive += 1;
      continue;
    }
    const clientCodeRaw = excelCell(r["ИД Клиента"] ?? r["ИД клиента"]);
    const orderRaw = excelCell(r["ИД Заказа"]);
    const created = excelCell(r["Дата создания записи"]);
    const paidDay = excelCell(r["Дата оплаты"]);
    payments.push({
      number,
      clientCodeRaw,
      clientBare: bareSalesDocClientCode(clientCodeRaw),
      // d0_* / f2-d0_* / nm_d0_* — zakaz bog‘lash
      orderNumber: orderRaw && /d0_/i.test(orderRaw) ? orderRaw : null,
      tip: excelCell(r["Тип"]),
      paymentTypeRaw: excelCell(r["Способ оплаты"]),
      paymentType: paymentTypeFromExcel(excelCell(r["Способ оплаты"])),
      amount: Math.round(amount * 100) / 100,
      agentCode: excelCell(r["Код агента"]),
      expeditorName: excelCell(r["Экспедитор"]),
      cashName: excelCell(r["Касса"]),
      comment: excelCell(r["Комментарий"]),
      paidAt: resolveDetailPaymentAt(paidDay, created),
      tradeDirRaw: excelCell(r["Нап. торг."])
    });
  }
  return { payments, skippedNoId, skippedNonPositive };
}
