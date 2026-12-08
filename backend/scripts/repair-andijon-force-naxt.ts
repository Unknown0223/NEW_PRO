/**
 * Andijon omboridagi import qilingan zakaz/to‘lovni Naxt tip/senaga o‘tkazadi.
 * trade_direction_id=null to‘lovlarni POMPI ga bog‘laydi (kartochka bo‘linmasin).
 *
 * npx tsx scripts/repair-andijon-force-naxt.ts [--apply] [--allow-prod]
 */
import { prisma } from "../src/config/database";

const TENANT = 1;
const POMPI = 1;

function assertDb(allowProd: boolean) {
  const host = (process.env.DATABASE_URL ?? "").replace(/^.*@/, "").split("/")[0] ?? "";
  const local = host.startsWith("localhost:") || host.startsWith("127.0.0.1:");
  if (!local && !allowProd) throw new Error(`faqat lokal yoki --allow-prod: ${host}`);
  if (!local && allowProd && process.env.ANDIJON_PROD_APPLY !== "1") {
    throw new Error("prod uchun ANDIJON_PROD_APPLY=1 kerak");
  }
  return { host, local };
}

async function main() {
  const args = process.argv.slice(2);
  const apply = args.includes("--apply");
  const allowProd = args.includes("--allow-prod");
  const target = assertDb(allowProd);

  const wh = await prisma.warehouse.findFirst({
    where: { tenant_id: TENANT, code: "001" },
    select: { id: true }
  });
  if (!wh) throw new Error("Andijon ombori yo‘q");

  // Faqat SalesDoc import (`d0_*`); dekabr jonli sonli zakazlarga tegilmaydi.
  const orderWhere = {
    tenant_id: TENANT,
    warehouse_id: wh.id,
    number: { startsWith: "d0_" },
    OR: [
      { price_type: { not: "1" } },
      { payment_method_ref: { not: "pm-naxt" } },
      { is_consignment: true },
      { comment: { equals: "Qarzdorlik 2025" } }
    ]
  };

  const ordersToFix = await prisma.order.count({ where: orderWhere });
  // SalesDoc to‘lov raqamlari: i4_18568, k1_18735, … (sodda sonli ilova to‘lovlari emas)
  const sdPayNumber = { number: { contains: "_" } };
  const payWhere = {
    tenant_id: TENANT,
    deleted_at: null,
    client: { warehouse_id: wh.id },
    ...sdPayNumber,
    OR: [
      {
        payment_type: {
          in: ["Qarzdorlik 2025", "Консигнация", "Консигнация_4", "Eski qarz"]
        }
      },
      { trade_direction_id: null }
    ]
  };
  const paysToFix = await prisma.payment.count({ where: payWhere });

  const sampleOrders = await prisma.order.findMany({
    where: orderWhere,
    take: 5,
    select: {
      number: true,
      price_type: true,
      payment_method_ref: true,
      is_consignment: true
    }
  });

  console.log(
    JSON.stringify(
      {
        target,
        apply,
        ordersToFix,
        paysToFix,
        sampleOrders
      },
      null,
      2
    )
  );

  if (!apply) {
    console.log(JSON.stringify({ dry: true, hint: "--apply" }));
    return;
  }

  const ord = await prisma.order.updateMany({
    where: { tenant_id: TENANT, warehouse_id: wh.id, number: { startsWith: "d0_" } },
    data: {
      price_type: "1",
      payment_method_ref: "pm-naxt",
      is_consignment: false
    }
  });

  // Faqat avtomatik «Qarzdorlik 2025» izohini tozalash
  await prisma.order.updateMany({
    where: {
      tenant_id: TENANT,
      warehouse_id: wh.id,
      number: { startsWith: "d0_" },
      comment: "Qarzdorlik 2025"
    },
    data: { comment: null }
  });

  const payType = await prisma.payment.updateMany({
    where: {
      tenant_id: TENANT,
      deleted_at: null,
      client: { warehouse_id: wh.id },
      number: { contains: "_" },
      payment_type: { in: ["Qarzdorlik 2025", "Консигнация", "Консигнация_4", "Eski qarz"] }
    },
    data: { payment_type: "Naxt" }
  });

  const payDir = await prisma.payment.updateMany({
    where: {
      tenant_id: TENANT,
      deleted_at: null,
      client: { warehouse_id: wh.id },
      number: { contains: "_" },
      trade_direction_id: null
    },
    data: { trade_direction_id: POMPI }
  });

  console.log(
    JSON.stringify({
      applied: true,
      ordersUpdated: ord.count,
      paymentsTypeUpdated: payType.count,
      paymentsDirectionUpdated: payDir.count
    })
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
