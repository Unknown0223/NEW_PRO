/**
 * Import qoldirgan to‘lovlarda Кто создал / Агент ni SalesDoc cash dan to‘ldirish.
 * npx tsx scripts/backfill-salesdoc-payment-creators.ts [pullRoot]
 * Default pullRoot: E:/salesdoc-pull yoki SALESDOC_PULL_ROOT
 */
import fs from "node:fs";
import path from "node:path";
import { prisma } from "../src/config/database";
import { resolveSalesDocPaymentCreatorFields } from "../src/modules/payments/salesdoc-payment-creator.pure";

const TENANT = 1;
const ROOT =
  process.argv[2]?.trim() ||
  process.env.SALESDOC_PULL_ROOT?.trim() ||
  (fs.existsSync("E:/salesdoc-pull") ? "E:/salesdoc-pull" : "D:/salesdoc-pull");

const DEALERS = [
  { dir: "andijon", branchHint: "and" },
  { dir: "namangan", branchHint: "nam" },
  { dir: "qoqon", branchHint: "qoq" },
  { dir: "fargona", branchHint: "far" }
] as const;

function loadNames(staffFile: string): Map<string, string> {
  const out = new Map<string, string>();
  if (!fs.existsSync(staffFile)) return out;
  const raw = JSON.parse(fs.readFileSync(staffFile, "utf8")) as {
    users?: Array<{ id?: string; name?: string }>;
    agents?: Array<{ id?: string; name?: string }>;
    expeditors?: Array<{ id?: string; name?: string }>;
    supervisors?: Array<{ id?: string; name?: string }>;
  };
  for (const list of [raw.users, raw.agents, raw.expeditors, raw.supervisors]) {
    for (const p of list ?? []) {
      if (p.id && p.name?.trim()) out.set(p.id, p.name.trim());
    }
  }
  return out;
}

async function main() {
  const dbUsers = await prisma.user.findMany({
    where: { tenant_id: TENANT },
    select: { id: true, code: true }
  });

  let updated = 0;
  for (const dealer of DEALERS) {
    const pul = path.join(ROOT, dealer.dir, "06-pul");
    const staffFile = path.join(ROOT, dealer.dir, "08-xodim", "staff.json");
    if (!fs.existsSync(pul)) continue;
    const nameBySdId = loadNames(staffFile);
    const userIdBySdId = new Map<string, number>();
    for (const u of dbUsers) {
      const code = (u.code ?? "").trim();
      const m = /d0_\d+/i.exec(code);
      if (!m) continue;
      const sd = m[0].toLowerCase();
      const prefer = code.toLowerCase().includes(dealer.branchHint);
      if (prefer || !userIdBySdId.has(sd)) userIdBySdId.set(sd, u.id);
    }

    const byNumber = new Map<
      string,
      ReturnType<typeof resolveSalesDocPaymentCreatorFields>
    >();
    for (const name of fs.readdirSync(pul)) {
      if (!name.startsWith("cash-") || name.startsWith("cash-clock")) continue;
      const rows = JSON.parse(fs.readFileSync(path.join(pul, name), "utf8")) as Array<{
        value?: string[];
      }>;
      const header = (rows[0]?.value ?? []).map((h) => String(h).toLowerCase());
      const at = (key: string, fallback: number) => {
        const i = header.indexOf(key);
        return i >= 0 ? i : fallback;
      };
      const iId = at("client_trans_id", 1);
      const iAgent = at("agent_id", 6);
      const iUser = at("create_by", 10);
      for (let i = 1; i < rows.length; i++) {
        const v = rows[i]?.value;
        const num = String(v?.[iId] ?? "").trim();
        if (!num) continue;
        byNumber.set(
          num,
          resolveSalesDocPaymentCreatorFields({
            createBySdId: String(v?.[iUser] ?? ""),
            agentSdId: String(v?.[iAgent] ?? ""),
            nameBySdId,
            userIdBySdId
          })
        );
      }
    }

    const nums = [...byNumber.keys()];
    for (let i = 0; i < nums.length; i += 500) {
      const chunk = nums.slice(i, i + 500);
      const rows = await prisma.payment.findMany({
        where: {
          tenant_id: TENANT,
          number: { in: chunk },
          OR: [
            { created_by_user_id: null },
            { source_created_by: null },
            { ledger_agent_id: null }
          ]
        },
        select: { id: true, number: true, created_by_user_id: true, source_created_by: true, ledger_agent_id: true }
      });
      for (const row of rows) {
        const fields = row.number ? byNumber.get(row.number) : null;
        if (!fields) continue;
        const data: {
          created_by_user_id?: number;
          source_created_by?: string;
          ledger_agent_id?: number;
        } = {};
        if (row.created_by_user_id == null && fields.created_by_user_id != null) {
          data.created_by_user_id = fields.created_by_user_id;
        }
        if (!row.source_created_by?.trim() && fields.source_created_by) {
          data.source_created_by = fields.source_created_by;
        }
        if (row.ledger_agent_id == null && fields.ledger_agent_id != null) {
          data.ledger_agent_id = fields.ledger_agent_id;
        }
        if (Object.keys(data).length === 0) continue;
        await prisma.payment.update({ where: { id: row.id }, data });
        updated += 1;
      }
    }
  }

  console.log(JSON.stringify({ root: ROOT, updated }, null, 2));
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
