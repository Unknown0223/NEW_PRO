/**
 * Sales Doctor smart kodini (products.code) katalog SKU ga bog‘laydi.
 * d0_* placeholder qatoridagi zakaz/qoldiq/qaytarish smart mahsulotga ko‘chadi.
 * Kod yo‘q mahsulotga kategoriya yoziladi.
 *
 * npx tsx scripts/repair-product-identity-from-salesdoc.ts <products.json> [--apply] [--allow-prod]
 * Prod: --allow-prod + ANDIJON_PROD_APPLY=1
 */
import fs from "node:fs";
import { Prisma, type PrismaClient } from "@prisma/client";

type Db = Prisma.TransactionClient | PrismaClient;
import { prisma } from "../src/config/database";
import {
  planProductIdentityRepair,
  type SalesDocProductRow
} from "./lib/salesdoc-product-identity.pure";

const TENANT = 1;

function assertDbTarget(allowProd: boolean) {
  const url = process.env.DATABASE_URL ?? "";
  const host = url.replace(/^.*@/, "").split("/")[0] ?? "";
  const local = host.startsWith("localhost:") || host.startsWith("127.0.0.1:");
  if (!local && !allowProd) throw new Error(`faqat lokal yoki --allow-prod: ${host}`);
  if (!local && allowProd && process.env.ANDIJON_PROD_APPLY !== "1") {
    throw new Error("prod uchun ANDIJON_PROD_APPLY=1 kerak");
  }
  return { host, local };
}

function sqlLiteral(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}

/** Prodga prisma’siz yuborish uchun. Identifikatorlar rejadagi butun sonlar. */
export function productIdentityRepairSql(plan: {
  links: Array<{ productId: number; sellCode: string }>;
  merges: Array<{ fromId: number; toId: number; sellCode: string }>;
  categories: Array<{ productId: number; categoryId: number }>;
  creates: Array<{ sku: string; sellCode: string; name: string; categoryId: number | null }>;
}): string {
  const lines: string[] = ["BEGIN;"];
  const move = (table: string, fromId: number, toId: number) =>
    `UPDATE ${table} SET product_id = ${toId} WHERE product_id = ${fromId};`;
  for (const merge of plan.merges) {
    const fromId = merge.fromId;
    const toId = merge.toId;
    lines.push(
      `UPDATE stock dst SET qty = dst.qty + src.qty, reserved_qty = dst.reserved_qty + src.reserved_qty, updated_at = NOW() FROM stock src WHERE src.product_id = ${fromId} AND dst.product_id = ${toId} AND dst.tenant_id = src.tenant_id AND dst.warehouse_id = src.warehouse_id;`,
      `DELETE FROM stock src USING stock dst WHERE src.product_id = ${fromId} AND dst.product_id = ${toId} AND dst.tenant_id = src.tenant_id AND dst.warehouse_id = src.warehouse_id;`,
      `UPDATE stock SET product_id = ${toId}, updated_at = NOW() WHERE product_id = ${fromId};`
    );
    for (const [table, keys] of [
      ["product_prices", "src.tenant_id = dst.tenant_id AND src.price_type = dst.price_type"],
      ["kpi_group_products", "src.kpi_group_id = dst.kpi_group_id"],
      ["product_segment_links", "src.segment_id = dst.segment_id"],
      ["product_trade_direction_links", "src.trade_direction_id = dst.trade_direction_id"],
      ["interchangeable_group_products", "src.group_id = dst.group_id"],
      [
        "retail_outlet_stocks",
        "src.tenant_id = dst.tenant_id AND src.stock_date = dst.stock_date AND src.client_id = dst.client_id"
      ],
      ["stock_take_lines", "src.stock_take_id = dst.stock_take_id"]
    ] as const) {
      lines.push(
        `DELETE FROM ${table} src USING ${table} dst WHERE src.product_id = ${fromId} AND dst.product_id = ${toId} AND ${keys};`,
        move(table, fromId, toId)
      );
    }
    for (const table of [
      "order_items",
      "sales_return_lines",
      "goods_receipt_lines",
      "invoice_lines",
      "waybill_lines",
      "warehouse_transfer_lines",
      "warehouse_correction_lines",
      "product_price_schedules",
      "product_packagings"
    ]) {
      lines.push(move(table, fromId, toId));
    }
    lines.push(
      `UPDATE bonus_rules SET product_ids = array_replace(product_ids, ${fromId}, ${toId}), bonus_product_ids = array_replace(bonus_product_ids, ${fromId}, ${toId}) WHERE ${fromId} = ANY(product_ids) OR ${fromId} = ANY(bonus_product_ids);`,
      `UPDATE bonus_rule_clauses SET product_ids = array_replace(product_ids, ${fromId}, ${toId}), bonus_product_ids = array_replace(bonus_product_ids, ${fromId}, ${toId}) WHERE ${fromId} = ANY(product_ids) OR ${fromId} = ANY(bonus_product_ids);`,
      `UPDATE products SET sell_code = NULL, is_active = false, sku = ${sqlLiteral(`__void_${fromId}`)} WHERE id = ${fromId};`
    );
  }
  for (const link of plan.links) {
    lines.push(
      `UPDATE products SET sell_code = ${sqlLiteral(link.sellCode)} WHERE id = ${link.productId} AND (sell_code IS NULL OR btrim(sell_code) = '');`
    );
  }
  for (const cat of plan.categories) {
    lines.push(
      `UPDATE products SET category_id = ${cat.categoryId} WHERE id = ${cat.productId} AND tenant_id = ${TENANT} AND category_id IS NULL;`
    );
  }
  for (const row of plan.creates) {
    const category = row.categoryId == null ? "NULL" : String(row.categoryId);
    lines.push(
      `INSERT INTO products (tenant_id, sku, name, sell_code, category_id, is_active, unit, created_at, updated_at) SELECT ${TENANT}, ${sqlLiteral(row.sku)}, ${sqlLiteral(row.name)}, ${sqlLiteral(row.sellCode)}, ${category}, true, 'dona', NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM products WHERE tenant_id = ${TENANT} AND sku = ${sqlLiteral(row.sku)});`
    );
  }
  lines.push("COMMIT;");
  return lines.join("\n");
}

function readJson(file: string): unknown {
  return JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
}

function loadSd(file: string): SalesDocProductRow[] {
  const raw = readJson(file) as {
    data?: Array<Record<string, unknown>>;
  };
  return (raw.data ?? [])
    .map((p) => {
      const id = String(p.id ?? "").trim();
      const code = String(p.code ?? "").trim();
      return {
        id,
        sku: (code || id).slice(0, 64),
        name: String(p.name ?? "").trim(),
        categoryKey: String(p.category_id ?? "").trim()
      };
    })
    .filter((row) => row.id);
}

async function moveRefs(db: Db, fromId: number, toId: number) {
  await db.$executeRaw`
    UPDATE stock dst
    SET qty = dst.qty + src.qty,
        reserved_qty = dst.reserved_qty + src.reserved_qty,
        updated_at = NOW()
    FROM stock src
    WHERE src.product_id = ${fromId}
      AND dst.product_id = ${toId}
      AND dst.tenant_id = src.tenant_id
      AND dst.warehouse_id = src.warehouse_id
  `;
  await db.$executeRaw`
    DELETE FROM stock src
    USING stock dst
    WHERE src.product_id = ${fromId}
      AND dst.product_id = ${toId}
      AND dst.tenant_id = src.tenant_id
      AND dst.warehouse_id = src.warehouse_id
  `;
  await db.$executeRaw`UPDATE stock SET product_id = ${toId}, updated_at = NOW() WHERE product_id = ${fromId}`;

  const dropThenMove: Array<{ table: string; keys: string }> = [
    { table: "product_prices", keys: "src.tenant_id = dst.tenant_id AND src.price_type = dst.price_type" },
    { table: "kpi_group_products", keys: "src.kpi_group_id = dst.kpi_group_id" },
    { table: "product_segment_links", keys: "src.segment_id = dst.segment_id" },
    { table: "product_trade_direction_links", keys: "src.trade_direction_id = dst.trade_direction_id" },
    { table: "interchangeable_group_products", keys: "src.group_id = dst.group_id" },
    {
      table: "retail_outlet_stocks",
      keys: "src.tenant_id = dst.tenant_id AND src.stock_date = dst.stock_date AND src.client_id = dst.client_id"
    },
    { table: "stock_take_lines", keys: "src.stock_take_id = dst.stock_take_id" }
  ];
  for (const item of dropThenMove) {
    await db.$executeRaw`
      DELETE FROM ${Prisma.raw(item.table)} src
      USING ${Prisma.raw(item.table)} dst
      WHERE src.product_id = ${fromId}
        AND dst.product_id = ${toId}
        AND ${Prisma.raw(item.keys)}
    `;
    await db.$executeRaw`
      UPDATE ${Prisma.raw(item.table)} SET product_id = ${toId} WHERE product_id = ${fromId}
    `;
  }

  const plain = [
    "order_items",
    "sales_return_lines",
    "goods_receipt_lines",
    "invoice_lines",
    "waybill_lines",
    "warehouse_transfer_lines",
    "warehouse_correction_lines",
    "product_price_schedules",
    "product_packagings"
  ];
  for (const table of plain) {
    await db.$executeRaw`
      UPDATE ${Prisma.raw(table)} SET product_id = ${toId} WHERE product_id = ${fromId}
    `;
  }

  await db.$executeRaw`
    UPDATE bonus_rules
    SET product_ids = array_replace(product_ids, ${fromId}, ${toId}),
        bonus_product_ids = array_replace(bonus_product_ids, ${fromId}, ${toId})
    WHERE ${fromId} = ANY(product_ids) OR ${fromId} = ANY(bonus_product_ids)
  `;
  await db.$executeRaw`
    UPDATE bonus_rule_clauses
    SET product_ids = array_replace(product_ids, ${fromId}, ${toId}),
        bonus_product_ids = array_replace(bonus_product_ids, ${fromId}, ${toId})
    WHERE ${fromId} = ANY(product_ids) OR ${fromId} = ANY(bonus_product_ids)
  `;
}

async function main() {
  const file = process.argv.find((arg) => !arg.startsWith("-") && arg.endsWith(".json"));
  if (!file) throw new Error("products.json yo‘li kerak");
  const apply = process.argv.includes("--apply");
  const emitIdx = process.argv.indexOf("--emit-sql");
  const emitPath = emitIdx >= 0 ? process.argv[emitIdx + 1] : "";
  const catalogFlag = process.argv.indexOf("--catalog");
  const catalogPath = catalogFlag >= 0 ? process.argv[catalogFlag + 1] : "";
  const target = emitPath && catalogPath ? { host: "catalog-file", local: true } : assertDbTarget(process.argv.includes("--allow-prod"));
  const sd = loadSd(file);
  const catalog = catalogPath
    ? (readJson(catalogPath) as Array<{
        id: number;
        sku: string;
        name: string;
        sell_code: string | null;
        category_id: number | null;
      }>)
    : await prisma.product.findMany({
        where: { tenant_id: TENANT },
        select: { id: true, sku: true, name: true, sell_code: true, category_id: true }
      });
  const plan = planProductIdentityRepair(
    catalog.map((row) => ({
      id: row.id,
      sku: row.sku,
      name: row.name,
      sellCode: row.sell_code,
      categoryId: row.category_id
    })),
    sd
  );
  console.log(
    JSON.stringify(
      {
        target,
        apply,
        sd: sd.length,
        links: plan.links.length,
        merges: plan.merges.length,
        categories: plan.categories.length,
        creates: plan.creates,
        mergeSample: plan.merges.slice(0, 8),
        categorySample: plan.categories
      },
      null,
      2
    )
  );
  if (emitPath) {
    fs.writeFileSync(emitPath, productIdentityRepairSql(plan));
    console.log(JSON.stringify({ sql: emitPath }, null, 2));
    return;
  }
  if (!apply) return;

  await prisma.$transaction(
    async (tx) => {
      for (const merge of plan.merges) {
        await moveRefs(tx, merge.fromId, merge.toId);
        await tx.product.update({
          where: { id: merge.fromId },
          data: { sell_code: null, is_active: false, sku: `__void_${merge.fromId}`.slice(0, 64) }
        });
      }
      for (const link of plan.links) {
        const row = await tx.product.findUnique({
          where: { id: link.productId },
          select: { sell_code: true }
        });
        if (row && !row.sell_code?.trim()) {
          await tx.product.update({
            where: { id: link.productId },
            data: { sell_code: link.sellCode }
          });
        }
      }
      for (const cat of plan.categories) {
        await tx.product.updateMany({
          where: { id: cat.productId, tenant_id: TENANT, category_id: null },
          data: { category_id: cat.categoryId }
        });
      }
      for (const row of plan.creates) {
        await tx.product.create({
          data: {
            tenant_id: TENANT,
            sku: row.sku,
            name: row.name,
            sell_code: row.sellCode,
            category_id: row.categoryId,
            is_active: true
          }
        });
      }
    },
    { timeout: 180_000 }
  );
  console.log(JSON.stringify({ applied: true }, null, 2));
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
