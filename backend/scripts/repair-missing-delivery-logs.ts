/**
 * Import zakazlarida jo‘natish/yetkazish jurnali yo‘q — hisobot eski sanada ko‘rmaydi.
 * Jurnal zakazning o‘z sanasiga yoziladi.
 *
 * npx tsx scripts/repair-missing-delivery-logs.ts [--apply] [--allow-prod]
 * Prod: --allow-prod + ANDIJON_PROD_APPLY=1
 */
import { prisma } from "../src/config/database";
import { ensureOrderDeliveryLogs } from "./lib/salesdoc-delivery-logs";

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

async function main() {
  const apply = process.argv.includes("--apply");
  const target = assertDbTarget(process.argv.includes("--allow-prod"));
  if (!apply) {
    const missing = await prisma.order.count({
      where: {
        tenant_id: 1,
        status: { in: ["delivered", "returned"] },
        status_logs: { none: { to_status: "delivered" } }
      }
    });
    console.log(JSON.stringify({ target, apply, missingDeliveredLogs: missing }, null, 2));
    return;
  }
  const inserted = await ensureOrderDeliveryLogs(prisma);
  console.log(JSON.stringify({ target, applied: true, inserted }, null, 2));
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
