/**
 * SD source_created_by bilan created_by_user nomi zid bo‘lsa — user_id ni SD operatorga qayta bog‘laydi.
 * Default dry-run. --apply yozadi.
 *
 * npx tsx scripts/repair-salesdoc-payment-creators-mismatch.ts [--apply]
 */
import { prisma } from "../src/config/database";
import { paymentCreatorNamesCompatible } from "../src/modules/payments/payment-created-by.pure";
import { loadSalesDoc } from "./lib/salesdoc-andijon-load";
import { buildSalesDocUserIdBySdId } from "./lib/salesdoc-marked-pay-maps";
import { sdOrderNumber } from "./lib/salesdoc-andijon-dates";
import fs from "node:fs";
import path from "node:path";

const TENANT = 1;
const APPLY = process.argv.includes("--apply");

function resolveRoot(): string {
  const env = process.env.SALESDOC_PULL_ROOT?.trim();
  if (env && fs.existsSync(path.join(env, "02-tovar", "products.json"))) return env;
  if (env && fs.existsSync(path.join(env, "andijon", "02-tovar", "products.json"))) {
    return path.join(env, "andijon");
  }
  return "D:/salesdoc-pull/andijon";
}

async function ensureOperatorCode(userId: number, sdId: string) {
  const code = `US-${sdId}`.slice(0, 40);
  const u = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, code: true }
  });
  if (!u) return;
  if ((u.code ?? "").trim()) return;
  await prisma.user.update({ where: { id: userId }, data: { code } });
}

async function main() {
  const root = resolveRoot();
  const data = loadSalesDoc(root, "Andijon");
  const dbUsers = await prisma.user.findMany({
    where: { tenant_id: TENANT },
    select: { id: true, code: true, name: true }
  });
  // Prefer exact US- codes; seed Abdulaziz Andijon as US-d0_72 if needed
  const abdul = dbUsers.find((u) => {
    const name = (u.name ?? "").toLowerCase();
    const code = (u.code ?? "").trim().toLowerCase();
    if (code.includes("us-d0_72")) return true;
    return name.includes("abdulaziz") && name.includes("andijon") && !code;
  });
  if (abdul) await ensureOperatorCode(abdul.id, "d0_72");

  const refreshed = await prisma.user.findMany({
    where: { tenant_id: TENANT },
    select: { id: true, code: true, name: true }
  });
  const userIdBySdId = buildSalesDocUserIdBySdId(refreshed, "and");
  for (const [sd, id] of data.staff.users.map((u) => [u.id, u] as const)) {
    const mapped = userIdBySdId.get(sd.toLowerCase());
    if (!mapped && sd === "d0_72" && abdul) userIdBySdId.set("d0_72", abdul.id);
    void id;
  }

  const createByByPay = new Map<string, string>();
  for (const c of data.cash) {
    if (!c.userId) continue;
    createByByPay.set(sdOrderNumber(c.id), c.userId);
  }

  const mismatched = await prisma.$queryRaw<
    Array<{
      id: number;
      number: string;
      created_by_user_id: number;
      source_created_by: string;
      uname: string;
    }>
  >`
    SELECT p.id, p.number, p.created_by_user_id, p.source_created_by, u.name AS uname
    FROM client_payments p
    JOIN users u ON u.id = p.created_by_user_id
    WHERE p.tenant_id = ${TENANT}
      AND p.deleted_at IS NULL
      AND p.created_by_user_id IS NOT NULL
      AND NULLIF(TRIM(p.source_created_by), '') IS NOT NULL
  `;

  let conflict = 0;
  let fixed = 0;
  let unresolved = 0;
  const samples: Array<Record<string, unknown>> = [];

  for (const row of mismatched) {
    if (paymentCreatorNamesCompatible(row.uname, row.source_created_by)) continue;
    conflict += 1;
    const sdUser = createByByPay.get(row.number) ?? createByByPay.get(String(row.number));
    const targetId = sdUser ? userIdBySdId.get(sdUser.toLowerCase()) ?? null : null;
    if (samples.length < 12) {
      samples.push({
        number: row.number,
        wrong: row.uname,
        source: row.source_created_by,
        sdUser,
        targetId
      });
    }
    if (!APPLY) continue;
    if (targetId != null && targetId !== row.created_by_user_id) {
      await prisma.payment.update({
        where: { id: row.id },
        data: { created_by_user_id: targetId }
      });
      fixed += 1;
    } else {
      // Clear wrong link — UI source_created_by ni ko‘rsatadi
      await prisma.payment.update({
        where: { id: row.id },
        data: { created_by_user_id: null }
      });
      unresolved += 1;
    }
  }

  console.log(
    JSON.stringify(
      { apply: APPLY, root, conflict, fixed, cleared_wrong_link: unresolved, samples },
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
  .finally(() => prisma.$disconnect());
