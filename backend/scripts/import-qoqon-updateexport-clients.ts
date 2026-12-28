/**
 * Qoqon UpdateExport → lokal mijozlar (client_code = qq_ + ИД).
 * Mahsulot/narxga tegmaydi. Ombor f5-WH, kassa Qoqon.
 *
 * npx tsx scripts/import-qoqon-updateexport-clients.ts [xlsx] [--dry]
 *   [--no-doc-prefix] [--allow-prod]
 */
import fs from "node:fs";
import path from "node:path";
import XLSX from "xlsx";
import { prisma } from "../src/config/database";
import { bareSalesDocClientCode, excelCell } from "./lib/andijon-detail-sales.pure";
import {
  QOQON_DOC_PREFIX,
  stripLegacyFilialDocPrefix,
  withBranchDocPrefix
} from "./lib/salesdoc-branch-doc-prefix.pure";

const TENANT = 1;

function assertDbTarget(allowProd: boolean) {
  const host = (process.env.DATABASE_URL ?? "").replace(/^.*@/, "").split("/")[0] ?? "";
  const local = host.startsWith("localhost:") || host.startsWith("127.0.0.1:");
  if (!local && !allowProd) throw new Error(`faqat lokal yoki --allow-prod: ${host}`);
  if (!local && allowProd && process.env.QOQON_PROD_APPLY !== "1") {
    throw new Error("prod uchun QOQON_PROD_APPLY=1 kerak");
  }
}

async function main() {
  const args = process.argv.slice(2).filter((a) => a !== "--");
  const dry = args.includes("--dry");
  const allowProd = args.includes("--allow-prod");
  assertDbTarget(allowProd);
  const docPrefix = args.includes("--no-doc-prefix") || allowProd ? "" : QOQON_DOC_PREFIX;
  const file =
    args.find((a) => !a.startsWith("--")) ||
    path.join(process.env.USERPROFILE || "", "Downloads", "UpdateExport 1796788658.xlsx");
  if (!fs.existsSync(file)) throw new Error(`fayl yo‘q: ${file}`);

  const wh = await prisma.warehouse.findFirst({
    where: { tenant_id: TENANT, code: "f5-WH" },
    select: { id: true }
  });
  const cash = await prisma.cashDesk.findFirst({
    where: { tenant_id: TENANT, name: { contains: "Qoqon", mode: "insensitive" } },
    select: { id: true }
  });
  if (!wh || !cash) throw new Error("Qoqon ombor/kassa yo‘q");

  const agents = await prisma.user.findMany({
    where: { tenant_id: TENANT, code: { startsWith: "PMQQ" } },
    select: { id: true, code: true }
  });
  const agentByCode = new Map(
    agents.filter((a) => a.code).map((a) => [a.code!.toUpperCase(), a.id])
  );
  const links = await prisma.slotUserLink.findMany({
    where: { tenant_id: TENANT, ended_at: null, user: { code: { startsWith: "PMQQ" } } },
    select: {
      user_id: true,
      slot_id: true,
      slot: { select: { direction_id: true, deleted_at: true, warehouse_id: true } }
    }
  });
  const slotByUser = new Map<number, number>();
  for (const l of links) {
    if (l.slot.deleted_at) continue;
    if (!slotByUser.has(l.user_id)) slotByUser.set(l.user_id, l.slot_id);
  }

  const wb = XLSX.readFile(file);
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[wb.SheetNames[0]!], {
    defval: ""
  });

  const byCode = new Map<
    string,
    {
      name: string;
      address: string;
      city: string;
      territory: string;
      phone: string;
      inn: string;
      agentCode: string;
    }
  >();
  for (const r of rows) {
    const rawId = excelCell(r["ИД клиента"]);
    if (!rawId) continue;
    const bare = stripLegacyFilialDocPrefix(bareSalesDocClientCode(rawId));
    const code = (
      docPrefix ? withBranchDocPrefix(bare, QOQON_DOC_PREFIX) : bare
    ).slice(0, 32);
    if (!code) continue;
    const name =
      excelCell(r["Название клиента"]) ||
      excelCell(r["Название фирмы "]) ||
      excelCell(r["Название фирмы"]) ||
      code;
    const agentCode = excelCell(r["Код агента"]);
    const prev = byCode.get(code);
    if (!prev) {
      byCode.set(code, {
        name,
        address: excelCell(r["Адрес"]),
        city: excelCell(r["Город"]),
        territory: excelCell(r["Территория"]),
        phone: excelCell(r["Телефон"]),
        inn: excelCell(r["ИНН"]),
        agentCode
      });
      continue;
    }
    if (name && (prev.name === code || name.length > prev.name.length)) prev.name = name;
    if (!prev.agentCode && agentCode) prev.agentCode = agentCode;
    if (!prev.address && excelCell(r["Адрес"])) prev.address = excelCell(r["Адрес"]);
  }

  const existing = await prisma.client.findMany({
    where: { tenant_id: TENANT, client_code: { in: [...byCode.keys()] } },
    select: { client_code: true }
  });
  const have = new Set(existing.map((c) => c.client_code).filter(Boolean) as string[]);

  let created = 0;
  let skipped = 0;
  let assignments = 0;
  for (const [code, row] of byCode) {
    if (have.has(code)) {
      skipped += 1;
      continue;
    }
    const agentId = row.agentCode
      ? agentByCode.get(row.agentCode.toUpperCase()) ?? null
      : null;
    if (dry) {
      created += 1;
      continue;
    }
    const client = await prisma.client.create({
      data: {
        tenant_id: TENANT,
        client_code: code,
        name: row.name.slice(0, 200),
        address: row.address || null,
        city: row.city || null,
        district: row.territory || null,
        region: "Qoqon",
        phone: row.phone || null,
        inn: row.inn || null,
        agent_id: agentId,
        warehouse_id: wh.id,
        cash_desk_id: cash.id,
        is_active: true
      }
    });
    created += 1;
    if (agentId) {
      const slotId = slotByUser.get(agentId);
      if (slotId) {
        await prisma.clientAgentAssignment.upsert({
          where: { client_id_slot: { client_id: client.id, slot: 1 } },
          create: {
            tenant_id: TENANT,
            client_id: client.id,
            slot: 1,
            agent_id: agentId,
            work_slot_id: slotId,
            auto_assign_status: "assigned",
            lock_type: "none"
          },
          update: {
            agent_id: agentId,
            work_slot_id: slotId,
            auto_assign_status: "assigned"
          }
        });
        assignments += 1;
      }
    }
  }

  console.log(
    JSON.stringify(
      {
        dry,
        file,
        excelUnique: byCode.size,
        created,
        skippedExisting: skipped,
        assignments,
        prefix: docPrefix || "(none)",
        sample: [...byCode.keys()].slice(0, 5)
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
