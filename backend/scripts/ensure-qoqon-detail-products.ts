/**
 * Qoqon batafsil savdo Excel → mahsulot/kategoriya moslash.
 * sell_code bo‘yicha yo‘qlar yaratiladi, nom/kategoriya yangilanadi, faollashtiriladi.
 * Narx: Excel `Цена` yoki `Сумма/Количество` bo‘lsa Naxt (1) price upsert.
 *
 * npx tsx scripts/ensure-qoqon-detail-products.ts [sales.xlsx] [--dry]
 */
import fs from "node:fs";
import path from "node:path";
import XLSX from "xlsx";
import { prisma } from "../src/config/database";
import { excelCell } from "./lib/andijon-detail-sales.pure";

const TENANT = 1;

function assertLocal() {
  const host = (process.env.DATABASE_URL ?? "").replace(/^.*@/, "").split("/")[0] ?? "";
  if (!host.startsWith("localhost:") && !host.startsWith("127.0.0.1:")) {
    throw new Error(`faqat lokal DB: ${host}`);
  }
}

function num(raw: unknown): number {
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  const t = String(raw ?? "")
    .replace(/\s/g, "")
    .replace(",", ".")
    .trim();
  const n = Number(t);
  return Number.isFinite(n) ? n : 0;
}

async function main() {
  assertLocal();
  const args = process.argv.slice(2).filter((a) => a !== "--");
  const dry = args.includes("--dry");
  const file =
    args.find((a) => !a.startsWith("--")) ||
    path.join(
      process.env.USERPROFILE || "",
      "Downloads",
      "Детальный отчёт по продажам (09-12-2026).xlsx"
    );
  if (!fs.existsSync(file)) throw new Error(`fayl yo‘q: ${file}`);

  const wb = XLSX.readFile(file);
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[wb.SheetNames[0]!], {
    range: 1,
    defval: ""
  });

  type Prod = { name: string; category: string; unitPrice: number };
  const bySell = new Map<string, Prod>();
  for (const r of rows) {
    const sell = excelCell(r["ИД Продукта"]);
    if (!sell || sell === "(blank)") continue;
    const name =
      excelCell(r["Продукт"]) ||
      excelCell(r["Название продукта"]) ||
      excelCell(r["Артикул продукта"]) ||
      sell;
    const category = excelCell(r["Категория продукта"]) || excelCell(r["Группа"]) || "SD";
    const qty = num(r["Количество"]);
    const sum = num(r["Сумма"]);
    const priceCol = num(r["Цена"]) || num(r["Цена продукта"]);
    const unitPrice = priceCol > 0 ? priceCol : qty !== 0 ? Math.abs(sum / qty) : 0;
    const prev = bySell.get(sell);
    if (!prev) {
      bySell.set(sell, { name, category, unitPrice });
      continue;
    }
    if (name && name !== sell && (prev.name === sell || name.length > prev.name.length)) {
      prev.name = name;
    }
    if (!prev.category && category) prev.category = category;
    if (unitPrice > 0 && (prev.unitPrice <= 0 || unitPrice < prev.unitPrice)) {
      prev.unitPrice = unitPrice;
    }
  }

  let createdCats = 0;
  let createdProducts = 0;
  let updatedProducts = 0;
  let activated = 0;
  let prices = 0;
  const catCache = new Map<string, number>();

  for (const [sell, meta] of bySell) {
    const catName = (meta.category || "SD").slice(0, 200);
    let catId = catCache.get(catName);
    if (catId == null) {
      const existingCat = await prisma.productCategory.findFirst({
        where: { tenant_id: TENANT, name: catName },
        select: { id: true }
      });
      if (existingCat) {
        catId = existingCat.id;
      } else if (!dry) {
        const created = await prisma.productCategory.create({
          data: {
            tenant_id: TENANT,
            name: catName,
            code: `SD-${catName}`.slice(0, 64)
          }
        });
        catId = created.id;
        createdCats += 1;
      } else {
        catId = -1;
        createdCats += 1;
      }
      catCache.set(catName, catId);
    }

    const existing = await prisma.product.findFirst({
      where: { tenant_id: TENANT, OR: [{ sell_code: sell }, { sku: sell }] },
      orderBy: { id: "asc" },
      select: { id: true, name: true, is_active: true, sell_code: true, sku: true }
    });

    if (!existing) {
      if (!dry) {
        const created = await prisma.product.create({
          data: {
            tenant_id: TENANT,
            sku: sell.slice(0, 64),
            name: meta.name.slice(0, 300),
            sell_code: sell.slice(0, 64),
            is_active: true,
            category_id: catId > 0 ? catId : null
          }
        });
        if (meta.unitPrice > 0) {
          await prisma.productPrice.upsert({
            where: {
              tenant_id_product_id_price_type: {
                tenant_id: TENANT,
                product_id: created.id,
                price_type: "1"
              }
            },
            create: {
              tenant_id: TENANT,
              product_id: created.id,
              price_type: "1",
              price: meta.unitPrice
            },
            update: { price: meta.unitPrice }
          });
          prices += 1;
        }
      }
      createdProducts += 1;
      continue;
    }

    const patch: {
      name?: string;
      sell_code?: string;
      is_active?: boolean;
      category_id?: number;
    } = {};
    if (meta.name && meta.name !== sell && existing.name !== meta.name) {
      patch.name = meta.name.slice(0, 300);
    }
    if (!existing.sell_code) patch.sell_code = sell.slice(0, 64);
    if (!existing.is_active) {
      patch.is_active = true;
      activated += 1;
    }
    if (catId > 0) patch.category_id = catId;
    if (Object.keys(patch).length) {
      if (!dry) {
        await prisma.product.update({ where: { id: existing.id }, data: patch });
      }
      updatedProducts += 1;
    }
    if (meta.unitPrice > 0 && !dry) {
      await prisma.productPrice.upsert({
        where: {
          tenant_id_product_id_price_type: {
            tenant_id: TENANT,
            product_id: existing.id,
            price_type: "1"
          }
        },
        create: {
          tenant_id: TENANT,
          product_id: existing.id,
          price_type: "1",
          price: meta.unitPrice
        },
        update: { price: meta.unitPrice }
      });
      prices += 1;
    }
  }

  console.log(
    JSON.stringify(
      {
        dry,
        file,
        excelProducts: bySell.size,
        createdCats,
        createdProducts,
        updatedProducts,
        activated,
        prices,
        sample: [...bySell.keys()].slice(0, 8)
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
