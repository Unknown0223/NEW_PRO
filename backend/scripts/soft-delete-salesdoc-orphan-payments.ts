/**
 * SD kassada yo‘q to‘lovlarni soft-delete (faqat aniq match).
 * Saqlanadi: Приход yoki type 3/9, musbat summa.
 *
 * Default: dry-run. Haqiqiy o‘chirish: --apply
 * SALESDOC_PULL_ROOT=D:/salesdoc-pull npx tsx scripts/soft-delete-salesdoc-orphan-payments.ts [--apply]
 */
import fs from "node:fs";
import path from "node:path";
import { prisma } from "../src/config/database";
import { salesDocMarkedOrderPrefix, sdOrderNumber } from "./lib/salesdoc-andijon-dates";
import { salesDocCashPaymentId } from "./lib/salesdoc-cash-payment-id.pure";

const TENANT = 1;
const ROOT = process.env.SALESDOC_PULL_ROOT?.trim() || "D:/salesdoc-pull";
const APPLY = process.argv.includes("--apply");

const DEALERS = [
  { dir: "andijon", desk: "Andijon Kassa", dealerId: "1" },
  { dir: "namangan", desk: "Namangan Kassa", dealerId: "2" },
  { dir: "qoqon", desk: "Qoqon Kassa", dealerId: "5" }
] as const;

function asRows(raw: unknown): string[][] {
  if (Array.isArray(raw)) {
    return raw
      .map((r) => {
        if (r && typeof r === "object" && Array.isArray((r as { value?: unknown }).value)) {
          return (r as { value: string[] }).value.map(String);
        }
        return Array.isArray(r) ? r.map(String) : null;
      })
      .filter((x): x is string[] => Boolean(x));
  }
  return [];
}

function loadCashPayNumbers(dir: string, dealerId: string): Set<string> {
  const folder = path.join(ROOT, dir, "06-pul");
  const out = new Set<string>();
  if (!fs.existsSync(folder)) return out;
  const prefix = salesDocMarkedOrderPrefix(dealerId);
  if (prefix) process.env.SALESDOC_ORDER_PREFIX = prefix;
  else delete process.env.SALESDOC_ORDER_PREFIX;

  for (const f of fs.readdirSync(folder).filter((x) => x.startsWith("cash-") && !x.startsWith("cash-clock-"))) {
    const raw = JSON.parse(fs.readFileSync(path.join(folder, f), "utf8"));
    const rows = asRows(raw);
    const header = rows[0] ?? [];
    for (const v of rows.slice(1)) {
      const id = salesDocCashPaymentId(header, v);
      if (!id) continue;
      out.add(sdOrderNumber(id));
      out.add(id);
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
    const ids = loadCashPayNumbers(d.dir, d.dealerId);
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
    const candidates = await prisma.$queryRaw<Array<{ id: number; number: string }>>`
      SELECT p.id, p.number
      FROM client_payments p
      JOIN clients c ON c.id = p.client_id AND c.tenant_id = ${TENANT}
      WHERE p.tenant_id = ${TENANT}
        AND p.cash_desk_id = ${desk.id}
        AND p.deleted_at IS NULL
        AND p.entry_kind = 'payment'
        AND (p.client_uuid IS NULL OR p.client_uuid = '')
        AND c.client_code = ANY(${clientCodes}::text[])
        AND NOT (p.number = ANY(${idList}::text[]))
    `;
    console.log(
      JSON.stringify({
        branch: d.dir,
        cashIds: ids.size,
        candidates: candidates.length,
        sample: candidates.slice(0, 5).map((x) => x.number),
        apply: APPLY
      })
    );
    if (!APPLY || candidates.length === 0) continue;
    // Xavfsizlik: agar match juda past bo‘lsa — to‘xtat
    if (candidates.length > ids.size * 0.5) {
      console.log(JSON.stringify({ branch: d.dir, aborted: "too many candidates vs cash ids" }));
      continue;
    }
    const delIds = candidates.map((c) => c.id);
    for (let i = 0; i < delIds.length; i += 2000) {
      const chunk = delIds.slice(i, i + 2000);
      const res = await prisma.$executeRaw`
        UPDATE client_payments
        SET deleted_at = NOW(), delete_reason_ref = 'sd-cash-orphan'
        WHERE id = ANY(${chunk}::int[]) AND tenant_id = ${TENANT} AND deleted_at IS NULL
      `;
      total += Number(res);
    }
  }
  console.log(JSON.stringify({ totalSoftDeleted: total, mode: APPLY ? "apply" : "dry-run" }));
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
