/**
 * Uch filial mijozining hududini o‘z katalogiga bog‘laydi.
 * Boshqa filial tumani district dan tushadi. Balans va zakaz tegilmaydi.
 *
 *   npx tsx scripts/bind-filial-territories.ts [excel-rows.json]
 */
import fs from "node:fs";
import { prisma } from "../src/config/database";
import { boundFilialTerritory, type FilialKey } from "./lib/salesdoc-filial-territory.pure";

const WAREHOUSE: Record<string, FilialKey> = {
  "001": "andijon",
  "f2-WH": "namangan",
  "f5-WH": "qoqon"
};

async function main() {
  const excelPath = process.argv[2];
  const excelByCode = new Map<string, string>();
  if (excelPath && fs.existsSync(excelPath)) {
    const rows = JSON.parse(fs.readFileSync(excelPath, "utf8")) as Array<{ code?: string; d?: string }>;
    for (const row of rows) {
      const code = (row.code ?? "").trim();
      if (code) excelByCode.set(code, row.d ?? "");
    }
  }

  const clients = await prisma.client.findMany({
    where: { tenant_id: 1, is_active: true, warehouse: { code: { in: ["001", "f2-WH", "f5-WH"] } } },
    select: { id: true, client_code: true, district: true, warehouse: { select: { code: true } } }
  });

  const groups = new Map<string, number[]>();
  let changed = 0;
  for (const client of clients) {
    const filial = WAREHOUSE[client.warehouse?.code ?? ""];
    if (!filial) continue;
    const fromExcel =
      filial === "namangan" && client.client_code ? excelByCode.get(client.client_code) : undefined;
    const source = fromExcel != null && fromExcel.trim() !== "" ? fromExcel : client.district;
    const next = boundFilialTerritory(filial, source);
    const current = (client.district ?? "").trim() || null;
    if (next === current) continue;
    const key = next ?? "";
    const ids = groups.get(key) ?? [];
    ids.push(client.id);
    groups.set(key, ids);
    changed += 1;
  }

  for (const [district, ids] of groups) {
    for (let i = 0; i < ids.length; i += 400) {
      await prisma.client.updateMany({
        where: { id: { in: ids.slice(i, i + 400) } },
        data: { district: district || null }
      });
    }
  }
  console.log(JSON.stringify({ clients: clients.length, changed, excel: excelByCode.size }));
  await prisma.$disconnect();
}

main().catch(async (err) => {
  console.error(err);
  await prisma.$disconnect();
  process.exit(1);
});
