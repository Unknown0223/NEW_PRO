/**
 * Qoqon: kassa kartasidagi orphan balans + tip/sena id → nom.
 * Tor variant: faqat client-balances.json kerak.
 * npx tsx scripts/repair-qoqon-orphan-balances.ts [balancesJsonPath]
 */
import fs from "node:fs";
import { prisma } from "../src/config/database";
import { applySalesDocPriceCatalog } from "./lib/salesdoc-price-catalog";
import { SALESDOC_BALANCE_ONLY_NAMES } from "./lib/salesdoc-marked-extra";
import {
  SALESDOC_PRICE_TYPE_ALIASES
} from "../src/modules/payments/salesdoc-price-type-aliases.pure";
import type { SdPriceType } from "./lib/salesdoc-andijon-dates";

const TENANT = 1;
const BRANCH = "Qoqon";
const WH_CODE = "f5-WH";

async function main() {
  const balancesPath =
    process.argv[2]?.trim() ||
    "/tmp/qoqon-client-balances.json";
  if (!fs.existsSync(balancesPath)) throw new Error(`yo‘q: ${balancesPath}`);
  const parsed = JSON.parse(fs.readFileSync(balancesPath, "utf8")) as {
    clients?: Array<{ id?: string; balance?: number }>;
  };
  const rows = parsed.clients ?? [];

  const wh = await prisma.warehouse.findFirst({
    where: { tenant_id: TENANT, code: WH_CODE },
    select: { id: true, name: true }
  });
  if (!wh) throw new Error("Qoqon ombor topilmadi");
  let desk = await prisma.cashDesk.findFirst({
    where: { tenant_id: TENANT, name: `${BRANCH} Kassa` },
    select: { id: true }
  });
  if (!desk) {
    desk = await prisma.cashDesk.create({
      data: { tenant_id: TENANT, code: "f5-K", name: `${BRANCH} Kassa` },
      select: { id: true }
    });
  }

  let created = 0;
  let written = 0;
  for (const row of rows) {
    const code = String(row.id ?? "").slice(0, 32);
    if (!code || !Number.isFinite(row.balance)) continue;
    let client = await prisma.client.findFirst({
      where: { tenant_id: TENANT, client_code: code },
      select: { id: true, warehouse_id: true }
    });
    if (!client) {
      const name = (SALESDOC_BALANCE_ONLY_NAMES[code] ?? code).slice(0, 300);
      client = await prisma.client.create({
        data: {
          tenant_id: TENANT,
          client_code: code,
          name,
          region: BRANCH,
          is_active: true,
          warehouse_id: wh.id,
          cash_desk_id: desk.id
        },
        select: { id: true, warehouse_id: true }
      });
      created += 1;
    } else if (SALESDOC_BALANCE_ONLY_NAMES[code]) {
      await prisma.client.update({
        where: { id: client.id },
        data: {
          name: SALESDOC_BALANCE_ONLY_NAMES[code],
          warehouse_id: wh.id,
          cash_desk_id: desk.id,
          region: BRANCH,
          is_active: true
        }
      });
    }
    const balance = Math.round(Number(row.balance) * 100) / 100;
    await prisma.clientBalance.upsert({
      where: { tenant_id_client_id: { tenant_id: TENANT, client_id: client.id } },
      create: { tenant_id: TENANT, client_id: client.id, balance },
      update: { balance }
    });
    written += 1;
  }

  const catalog: SdPriceType[] = Object.entries(SALESDOC_PRICE_TYPE_ALIASES).map(
    ([id, name]) => ({ id, name, kind: "sale" as const })
  );
  const priceTypes = await applySalesDocPriceCatalog(prisma, catalog);

  let renamed = 0;
  for (const [id, name] of Object.entries(SALESDOC_PRICE_TYPE_ALIASES)) {
    const res = await prisma.order.updateMany({
      where: { tenant_id: TENANT, warehouse_id: wh.id, price_type: id },
      data: { price_type: name }
    });
    renamed += res.count;
  }

  const bal = await prisma.clientBalance.aggregate({
    where: { tenant_id: TENANT, client: { warehouse_id: wh.id } },
    _sum: { balance: true },
    _count: true
  });

  console.log(
    JSON.stringify(
      {
        warehouse: wh,
        created,
        cardBalances: written,
        priceTypes,
        ordersPriceTypeRenamed: renamed,
        balanceCount: bal._count,
        balanceSum: bal._sum.balance
      },
      null,
      2
    )
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
