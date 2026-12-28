/**
 * Exceldagi mijozlardan boshqasini Andijon hujjatidan olib tashlaydi.
 * Har bir qolgan mijozga bitta faol ishchi o‘rin (agent kodi → slot_user_links).
 * npx tsx scripts/bind-andijon-client-workslots.ts <savdo.xlsx> <tolov.xlsx>
 */
import XLSX from "xlsx";
import { prisma } from "../src/config/database";

const TENANT = 1;

function assertLocal() {
  const host = (process.env.DATABASE_URL ?? "").replace(/^.*@/, "").split("/")[0] ?? "";
  if (!host.startsWith("localhost:") && !host.startsWith("127.0.0.1:")) {
    throw new Error(`lokal emas: ${host}`);
  }
}

function column(header: string[], names: string[]): number {
  for (const name of names) {
    const ix = header.findIndex((h) => h.trim() === name);
    if (ix >= 0) return ix;
  }
  return -1;
}

function clientCodes(file: string, names: string[]): string[] {
  const wb = XLSX.readFile(file);
  const rows = XLSX.utils.sheet_to_json<(string | number)[]>(wb.Sheets[wb.SheetNames[0]], {
    header: 1,
    defval: ""
  });
  let headerAt = 0;
  let ix = -1;
  for (let i = 0; i < Math.min(rows.length, 5); i++) {
    ix = column(rows[i].map(String), names);
    if (ix >= 0) {
      headerAt = i;
      break;
    }
  }
  if (ix < 0) throw new Error(`mijoz id ustuni yo'q: ${file}`);
  const codes = new Set<string>();
  for (const row of rows.slice(headerAt + 1)) {
    const code = String(row[ix] ?? "").trim();
    if (code && code !== "-") codes.add(code.slice(0, 32));
  }
  return [...codes];
}

async function main() {
  assertLocal();
  const sales = process.argv[2];
  const payments = process.argv[3];
  if (!sales || !payments) throw new Error("savdo va to'lov excel yo'li kerak");
  const allowed = new Set([
    ...clientCodes(sales, ["ИД клиента"]),
    ...clientCodes(payments, ["ИД Клиента", "ИД клиента"])
  ]);
  const wh = await prisma.warehouse.findFirst({
    where: { tenant_id: TENANT, code: "001" },
    select: { id: true }
  });
  if (!wh) throw new Error("Andijon ombori yo'q");

  const clients = await prisma.client.findMany({
    where: { tenant_id: TENANT, warehouse_id: wh.id },
    select: { id: true, client_code: true, agent_id: true }
  });
  const outside = clients.filter((c) => !c.client_code || !allowed.has(c.client_code.trim())).length;

  const links = await prisma.slotUserLink.findMany({
    where: { tenant_id: TENANT, ended_at: null },
    select: { user_id: true, slot_id: true, slot: { select: { direction_id: true, deleted_at: true } } }
  });
  const slotByUser = new Map<number, { slotId: number; directionId: number | null }>();
  for (const link of links) {
    if (link.slot.deleted_at) continue;
    if (!slotByUser.has(link.user_id)) {
      slotByUser.set(link.user_id, { slotId: link.slot_id, directionId: link.slot.direction_id });
    }
  }

  let bound = 0;
  let noSlot = 0;
  for (const client of clients) {
    if (!client.agent_id) continue;
    const slot = slotByUser.get(client.agent_id);
    if (!slot) {
      noSlot += 1;
      continue;
    }
    await prisma.clientAgentAssignment.deleteMany({
      where: { tenant_id: TENANT, client_id: client.id, slot: { not: 1 } }
    });
    await prisma.clientAgentAssignment.upsert({
      where: { client_id_slot: { client_id: client.id, slot: 1 } },
      create: {
        tenant_id: TENANT,
        client_id: client.id,
        slot: 1,
        agent_id: client.agent_id,
        work_slot_id: slot.slotId,
        auto_assign_status: "assigned",
        lock_type: "none"
      },
      update: {
        agent_id: client.agent_id,
        work_slot_id: slot.slotId,
        auto_assign_status: "assigned"
      }
    });
    await prisma.order.updateMany({
      where: { tenant_id: TENANT, client_id: client.id },
      data: {
        agent_id: client.agent_id,
        work_slot_id: slot.slotId,
        trade_direction_id: slot.directionId
      }
    });
    await prisma.payment.updateMany({
      where: { tenant_id: TENANT, client_id: client.id },
      data: { trade_direction_id: slot.directionId }
    });
    bound += 1;
  }
  const left = await prisma.client.count({ where: { tenant_id: TENANT, warehouse_id: wh.id } });
  console.log(JSON.stringify({ allowed: allowed.size, outsideExcel: outside, bound, noSlot, left }));
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
