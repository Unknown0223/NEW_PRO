/**
 * SD kassa (type 3/9) da yo‘q Andijon/Namangan/Qoqon to‘lovlarini soft-delete.
 * npx tsx scripts/soft-delete-salesdoc-orphan-payments.ts
 */
import fs from "node:fs";
import path from "node:path";
import { prisma } from "../src/config/database";

const TENANT = 1;
const ROOT = process.env.SALESDOC_PULL_ROOT?.trim() || "D:/salesdoc-pull";
const DEALERS = [
  { dir: "andijon", desk: "Andijon Kassa" },
  { dir: "namangan", desk: "Namangan Kassa" },
  { dir: "qoqon", desk: "Qoqon Kassa" }
] as const;

function loadCashPayIds(dir: string): Set<string> {
  const folder = path.join(ROOT, dir, "06-pul");
  const out = new Set<string>();
  if (!fs.existsSync(folder)) return out;
  for (const f of fs.readdirSync(folder).filter((x) => x.startsWith("cash-"))) {
    const raw = JSON.parse(fs.readFileSync(path.join(folder, f), "utf8")) as Array<{ value?: string[] }>;
    if (!Array.isArray(raw)) continue;
    for (const r of raw) {
      const v = r.value ?? (r as unknown as string[]);
      if (!Array.isArray(v) || v[0] === "prefix") continue;
      const type = String(v[4] ?? "");
      if (type !== "3" && type !== "9") continue;
      const id = String(v[1] ?? "").trim();
      if (id) out.add(id);
    }
  }
  return out;
}

function loadSdClientCodes(dir: string): string[] {
  const file = path.join(ROOT, dir, "03-mijoz", "clients.json");
  if (!fs.existsSync(file)) return [];
  const raw = JSON.parse(fs.readFileSync(file, "utf8")) as { rows?: unknown[][] };
  const out: string[] = [];
  for (const row of raw.rows ?? []) {
    const code = String(row[1] ?? "").trim().slice(0, 32);
    if (code) out.push(code);
  }
  return out;
}

async function main() {
  let total = 0;
  for (const d of DEALERS) {
    const ids = loadCashPayIds(d.dir);
    const clientCodes = loadSdClientCodes(d.dir);
    const desk = await prisma.cashDesk.findFirst({
      where: { tenant_id: TENANT, name: d.desk },
      select: { id: true }
    });
    if (!desk || ids.size === 0 || clientCodes.length === 0) {
      console.log(JSON.stringify({ branch: d.dir, skip: true, cashIds: ids.size, clients: clientCodes.length }));
      continue;
    }
    const idList = [...ids];
    // Faqat SD mijozlari + client_uuid bo‘sh (import axlat) + kassa raqami SD da yo‘q
    const res = await prisma.$executeRaw`
      UPDATE client_payments p
      SET deleted_at = NOW(),
          delete_reason_ref = 'sd-cash-orphan'
      FROM clients c
      WHERE p.tenant_id = ${TENANT}
        AND c.tenant_id = ${TENANT}
        AND p.client_id = c.id
        AND p.cash_desk_id = ${desk.id}
        AND p.deleted_at IS NULL
        AND p.entry_kind = 'payment'
        AND (p.client_uuid IS NULL OR p.client_uuid = '')
        AND c.client_code = ANY(${clientCodes}::text[])
        AND NOT (p.number = ANY(${idList}::text[]))
    `;
    total += Number(res);
    console.log(JSON.stringify({ branch: d.dir, cashIds: ids.size, softDeleted: Number(res) }));
  }
  console.log(JSON.stringify({ totalSoftDeleted: total }));
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
