/**
 * Qoqon lokal: f5-/bare → qq_; Qarzdorlik/Консигнация → Перечисление + komment.
 * npx tsx scripts/repair-qoqon-qq-prefix-and-pays.ts [pay.xlsx] [filial.xlsx] [--apply]
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { prisma } from "../src/config/database";
import { loadClientBalanceView } from "../src/modules/client-balances/client-balance-view";
import { Prisma } from "@prisma/client";
import {
  parseDetailPaymentsWorkbook,
  parseDetailSalesWorkbook,
  prefixDetailDocIds
} from "./lib/andijon-detail-sales-parse";
import {
  decodeHtmlEntities,
  isQoqonDebtOrConsignmentPay,
  mapQoqonDetailPriceType,
  qoqonPaymentNote,
  qoqonPaymentTypeFromExcel
} from "./lib/andijon-detail-sales.pure";
import {
  QOQON_DOC_PREFIX,
  normalizeQoqonDocId
} from "./lib/salesdoc-branch-doc-prefix.pure";

const require = createRequire(import.meta.url);
const XLSX = require("xlsx") as typeof import("xlsx");

const TENANT = 1;
const APPLY = process.argv.includes("--apply");
const OLD_PREFIX = "f5-";

type ClientRow = { id: number; client_code: string | null; name: string };

function assertLocal() {
  const host = (process.env.DATABASE_URL ?? "").replace(/^.*@/, "").split("/")[0] ?? "";
  if (!host.startsWith("localhost:") && !host.startsWith("127.0.0.1:")) {
    throw new Error(`faqat lokal DB: ${host}`);
  }
}

async function mergeClient(fromId: number, intoId: number) {
  await prisma.order.updateMany({
    where: { tenant_id: TENANT, client_id: fromId },
    data: { client_id: intoId }
  });
  await prisma.payment.updateMany({
    where: { tenant_id: TENANT, client_id: fromId },
    data: { client_id: intoId }
  });
  await prisma.client.update({
    where: { id: fromId },
    data: {
      is_active: false,
      merged_into_client_id: intoId,
      client_code: `merged_${fromId}`
    }
  });
}

async function main() {
  assertLocal();
  const files = process.argv.slice(2).filter((a) => !a.startsWith("--") && a.endsWith(".xlsx"));
  const payFile =
    files[0] || path.join(process.env.USERPROFILE || "", "Downloads", "Data export.xlsx");
  const filialFile =
    files[1] || path.join(process.env.USERPROFILE || "", "Downloads", "Data export (1).xlsx");
  const salesFile = path.join(
    process.env.USERPROFILE || "",
    "Downloads",
    "Детальный отчёт по продажам (08-12-2026).xlsx"
  );

  const wh = await prisma.warehouse.findFirst({
    where: { tenant_id: TENANT, code: "f5-WH" },
    select: { id: true }
  });
  const cash = await prisma.cashDesk.findFirst({
    where: { tenant_id: TENANT, name: { contains: "Qoqon", mode: "insensitive" } },
    select: { id: true }
  });
  if (!wh || !cash) throw new Error("Qoqon ombor/kassa yo‘q");

  const clients = await prisma.client.findMany({
    where: { tenant_id: TENANT, warehouse_id: wh.id },
    select: { id: true, client_code: true, name: true }
  });
  let clientRenames = 0;
  let clientMerged = 0;
  const codeMap = new Map<string, string>();
  const byCode = new Map(clients.map((c) => [c.client_code ?? "", c]));

  for (const c of clients) {
    const old = c.client_code ?? "";
    if (!old.toLowerCase().startsWith(OLD_PREFIX.toLowerCase())) continue;
    const next = normalizeQoqonDocId(old).slice(0, 32);
    if (!next || next === old) continue;
    const clash = byCode.get(next);
    if (clash && clash.id !== c.id) {
      if (APPLY) await mergeClient(c.id, clash.id);
      clientMerged += 1;
      codeMap.set(old, next);
      continue;
    }
    codeMap.set(old, next);
    if (APPLY) {
      await prisma.client.update({ where: { id: c.id }, data: { client_code: next } });
      byCode.delete(old);
      byCode.set(next, { ...c, client_code: next });
    }
    clientRenames += 1;
  }

  const clients2: ClientRow[] = APPLY
    ? await prisma.client.findMany({
        where: { tenant_id: TENANT, warehouse_id: wh.id, merged_into_client_id: null },
        select: { id: true, client_code: true, name: true }
      })
    : clients;
  const haveQq = new Set(
    clients2
      .map((c) => c.client_code ?? "")
      .filter((c) => c.toLowerCase().startsWith(QOQON_DOC_PREFIX.toLowerCase()))
  );
  for (const c of clients2) {
    const old = c.client_code ?? "";
    if (!old || old.toLowerCase().startsWith(QOQON_DOC_PREFIX.toLowerCase())) continue;
    if (old.toLowerCase().startsWith(OLD_PREFIX.toLowerCase())) continue;
    if (/^merged[_-]/i.test(old) || old.startsWith("sd-")) continue;
    const next = normalizeQoqonDocId(old).slice(0, 32);
    if (haveQq.has(next)) {
      const survivor = clients2.find((x) => x.client_code === next);
      if (survivor && APPLY) await mergeClient(c.id, survivor.id);
      clientMerged += 1;
      codeMap.set(old, next);
      continue;
    }
    codeMap.set(old, next);
    if (APPLY) {
      await prisma.client.update({ where: { id: c.id }, data: { client_code: next } });
      haveQq.add(next);
    }
    clientRenames += 1;
  }

  let orderRenames = 0;
  for (const o of await prisma.order.findMany({
    where: { tenant_id: TENANT, warehouse_id: wh.id },
    select: { id: true, number: true }
  })) {
    const next = normalizeQoqonDocId(o.number).slice(0, 64);
    if (!next || next === o.number) continue;
    if (APPLY) await prisma.order.update({ where: { id: o.id }, data: { number: next } });
    orderRenames += 1;
  }

  let payRenames = 0;
  for (const p of await prisma.payment.findMany({
    where: { tenant_id: TENANT, cash_desk_id: cash.id, deleted_at: null },
    select: { id: true, number: true }
  })) {
    if (!p.number) continue;
    const next = normalizeQoqonDocId(p.number).slice(0, 64);
    if (!next || next === p.number) continue;
    if (APPLY) await prisma.payment.update({ where: { id: p.id }, data: { number: next } });
    payRenames += 1;
  }

  let payRepaired = 0;
  if (fs.existsSync(payFile)) {
    const raw = parseDetailPaymentsWorkbook(payFile);
    const shaped = prefixDetailDocIds([], raw.payments, QOQON_DOC_PREFIX);
    for (const p of shaped.payments) {
      const barePay = p.number.replace(/^(qq_|f5[-_])/i, "");
      const nums = [
        normalizeQoqonDocId(barePay).slice(0, 64),
        `${OLD_PREFIX}${barePay}`.slice(0, 64),
        barePay.slice(0, 64)
      ];
      const methodRaw = p.paymentTypeRaw || p.paymentType;
      const tipDebt =
        isQoqonDebtOrConsignmentPay(p.tip) || isQoqonDebtOrConsignmentPay(methodRaw);
      const finalType = tipDebt ? "Перечисление" : qoqonPaymentTypeFromExcel(methodRaw);
      const note = qoqonPaymentNote({
        paymentTypeRaw: methodRaw,
        tip: p.tip,
        excelComment: p.comment
      });
      if (!tipDebt && finalType === "Naxt" && !note) continue;
      const row = await prisma.payment.findFirst({
        where: {
          tenant_id: TENANT,
          cash_desk_id: cash.id,
          deleted_at: null,
          number: { in: nums }
        },
        select: { id: true, payment_type: true, note: true }
      });
      if (!row) continue;
      if (row.payment_type === finalType && (row.note || "") === (note || "")) continue;
      if (APPLY) {
        await prisma.payment.update({
          where: { id: row.id },
          data: { payment_type: finalType.slice(0, 64), note }
        });
      }
      payRepaired += 1;
    }
  }

  let orderTypes = 0;
  if (fs.existsSync(salesFile)) {
    const parsed = parseDetailSalesWorkbook(salesFile, { dealer: "qoqon" });
    const byOrder = new Map<string, { key: string; raw: string }>();
    for (const line of parsed.lines) {
      const key = mapQoqonDetailPriceType(line.priceTypeRaw || line.priceTypeKey);
      const num = normalizeQoqonDocId(line.orderNumber).slice(0, 64);
      if (num) byOrder.set(num, { key, raw: line.priceTypeRaw });
    }
    for (const [number, info] of byOrder) {
      const o = await prisma.order.findFirst({
        where: {
          tenant_id: TENANT,
          warehouse_id: wh.id,
          number: { in: [number, number.replace(/^qq_/i, OLD_PREFIX)] }
        },
        select: { id: true, price_type: true, payment_method_ref: true, is_consignment: true }
      });
      if (!o) continue;
      const method =
        info.key === "D0_2" || info.key === "D0_19"
          ? "pm-perechisleniye"
          : info.key === "D0_3"
            ? "pm-terminal"
            : "pm-naxt";
      const cons = info.key === "D0_2" || info.key === "D0_19";
      if (
        o.price_type === info.key &&
        o.payment_method_ref === method &&
        o.is_consignment === cons
      ) {
        continue;
      }
      if (APPLY) {
        await prisma.order.update({
          where: { id: o.id },
          data: {
            price_type: info.key.slice(0, 128),
            payment_method_ref: method,
            is_consignment: cons,
            comment:
              cons && /qarzdorlik/i.test(info.raw)
                ? "Qarzdorlik 2025"
                : cons
                  ? "Консигнация"
                  : undefined
          }
        });
      }
      orderTypes += 1;
    }
  }

  let filialNote = false;
  if (fs.existsSync(filialFile)) {
    const wb = XLSX.readFile(filialFile);
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[wb.SheetNames[0]!], {
      defval: ""
    });
    const row = rows[0] ?? {};
    const rawComment = decodeHtmlEntities(
      String(row["Комментарии"] ?? row["Комментарий"] ?? "").trim()
    );
    const tip = String(row["Тип"] ?? "");
    const debtDoc = tip.match(/\(([^)]+)\)/)?.[1]?.trim() || "d3_9487";
    const note = ["Qarzdorlik 2025", rawComment].filter(Boolean).join(" | ");
    const client = await prisma.client.findFirst({
      where: {
        tenant_id: TENANT,
        warehouse_id: wh.id,
        OR: [
          { client_code: "qq_2300" },
          { client_code: "qq_y2_2300" },
          { name: { equals: "Filial Klent", mode: "insensitive" } }
        ]
      },
      select: { id: true, client_code: true }
    });
    if (client && note) {
      const align = await prisma.payment.findFirst({
        where: {
          tenant_id: TENANT,
          client_id: client.id,
          deleted_at: null,
          OR: [
            { number: { contains: "2300" } },
            { number: { contains: "excel_align" } },
            { entry_kind: "client_expense", amount: new Prisma.Decimal(58768200) }
          ]
        },
        select: { id: true }
      });
      if (align) {
        if (APPLY) {
          await prisma.payment.update({
            where: { id: align.id },
            data: {
              payment_type: "Перечисление",
              note,
              number: "qq_align_2300",
              source_created_by: `Filial debt ${debtDoc}`
            }
          });
        }
        filialNote = true;
      }
    }
  }

  if (APPLY) {
    const ids = (
      await prisma.client.findMany({
        where: { tenant_id: TENANT, warehouse_id: wh.id },
        select: { id: true }
      })
    ).map((c) => c.id);
    const nets = await loadClientBalanceView(TENANT, ids, "card_net");
    for (const id of ids) {
      const bal = nets.get(id) ?? new Prisma.Decimal(0);
      await prisma.clientBalance.upsert({
        where: { tenant_id_client_id: { tenant_id: TENANT, client_id: id } },
        create: { tenant_id: TENANT, client_id: id, balance: bal },
        update: { balance: bal }
      });
    }
  }

  const pref = await prisma.$queryRaw<Array<{ pref: string; n: number }>>`
    SELECT left(client_code, 3) AS pref, count(*)::int AS n
    FROM clients WHERE tenant_id=1 AND warehouse_id=${wh.id}
    GROUP BY 1 ORDER BY n DESC LIMIT 5
  `;
  const pt = await prisma.$queryRaw<Array<{ payment_type: string; n: number }>>`
    SELECT payment_type, count(*)::int AS n
    FROM client_payments WHERE tenant_id=1 AND cash_desk_id=${cash.id} AND deleted_at IS NULL
    GROUP BY 1 ORDER BY n DESC LIMIT 10
  `;

  console.log(
    JSON.stringify(
      {
        apply: APPLY,
        clientRenames,
        clientMerged,
        orderRenames,
        payRenames,
        payRepaired,
        orderTypes,
        filialNote,
        sampleCodeMap: [...codeMap.entries()].slice(0, 5),
        clientPrefixTop: pref,
        paymentTypes: pt
      },
      null,
      2
    )
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
