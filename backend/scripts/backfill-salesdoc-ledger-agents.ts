/**
 * SalesDoc staff id (d0_*) → lokal agent; zakaz/to‘lov/mijoz agentlarini to‘ldiradi.
 *
 * SALESDOC_PULL_ROOT=D:/salesdoc-pull npx tsx scripts/backfill-salesdoc-ledger-agents.ts
 */
import fs from "node:fs";
import path from "node:path";
import { prisma } from "../src/config/database";
import { salesDocMarkedOrderPrefix, sdOrderNumber } from "./lib/salesdoc-andijon-dates";
import { loadSalesDoc } from "./lib/salesdoc-andijon-load";
import { majoritySalesDocStaffIds } from "../src/modules/payments/salesdoc-staff-user-maps.pure";

const TENANT = 1;
const ROOT = process.env.SALESDOC_PULL_ROOT?.trim() || "D:/salesdoc-pull";

const DEALERS = [
  { dir: "andijon", branch: "Andijon", dealerId: "1", whCode: "001", desk: "Andijon Kassa" },
  { dir: "namangan", branch: "Namangan", dealerId: "2", whCode: "f2-WH", desk: "Namangan Kassa" },
  { dir: "qoqon", branch: "Qoqon", dealerId: "5", whCode: "f5-WH", desk: "Qoqon Kassa" }
] as const;

function normName(s: string): string {
  return s
    .toLowerCase()
    .replace(/[''`ʻʼ‘’]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

type StaffRow = { id: string; name: string; code: string };

function loadStaffAgents(dir: string): StaffRow[] {
  const file = path.join(ROOT, dir, "08-xodim", "staff.json");
  if (!fs.existsSync(file)) return [];
  const raw = JSON.parse(fs.readFileSync(file, "utf8")) as {
    agents?: Array<{ id?: string; name?: string; code?: string }>;
  };
  return (raw.agents ?? [])
    .map((a) => ({
      id: String(a.id ?? "")
        .trim()
        .toLowerCase(),
      name: String(a.name ?? "").trim(),
      code: String(a.code ?? "")
        .trim()
        .toUpperCase()
    }))
    .filter((a) => a.id);
}

function buildSdIdToUserId(
  staff: StaffRow[],
  users: Array<{ id: number; name: string | null; code: string | null; branch: string | null }>
): Map<string, number> {
  const byCode = new Map<string, number[]>();
  const byName = new Map<string, number[]>();
  for (const u of users) {
    const code = (u.code ?? "").trim().toUpperCase();
    if (code) {
      const list = byCode.get(code) ?? [];
      list.push(u.id);
      byCode.set(code, list);
    }
    const nn = normName(u.name ?? "");
    if (nn) {
      const list = byName.get(nn) ?? [];
      list.push(u.id);
      byName.set(nn, list);
    }
  }

  const pick = (ids: number[] | undefined, preferPm: boolean): number | null => {
    if (!ids?.length) return null;
    if (ids.length === 1) return ids[0]!;
    // PM* / PMAND* / PMNAM* afzal; SD-/DEL- dan keyin
    const scored = [...ids].sort((a, b) => {
      const ua = users.find((x) => x.id === a);
      const ub = users.find((x) => x.id === b);
      const score = (c: string | null | undefined) => {
        const t = (c ?? "").toUpperCase();
        if (t.startsWith("PM")) return 0;
        if (t.startsWith("DEL-")) return 2;
        if (t.startsWith("SD-")) return 3;
        return 1;
      };
      return score(ua?.code) - score(ub?.code) || a - b;
    });
    if (preferPm) return scored[0]!;
    return scored[0]!;
  };

  const out = new Map<string, number>();
  for (const s of staff) {
    const byN = pick(byName.get(normName(s.name)), true);
    if (byN) {
      out.set(s.id, byN);
      continue;
    }
    const byC = pick(byCode.get(s.code), true);
    if (byC) out.set(s.id, byC);
  }
  return out;
}

async function main() {
  const users = await prisma.user.findMany({
    where: { tenant_id: TENANT, role: { in: ["agent", "expeditor", "supervisor"] }, is_active: true },
    select: { id: true, name: true, code: true, branch: true, role: true }
  });
  const agents = users.filter((u) => u.role === "agent");

  let ordersUpdated = 0;
  let paysUpdated = 0;
  let clientsUpdated = 0;
  let orderFallback = 0;
  let payFallback = 0;

  for (const dealer of DEALERS) {
    const staff = loadStaffAgents(dealer.dir);
    const sdToUser = buildSdIdToUserId(staff, agents);
    console.log(JSON.stringify({ branch: dealer.branch, staff: staff.length, mapped: sdToUser.size }));

    const prefix = salesDocMarkedOrderPrefix(dealer.dealerId);
    if (prefix) process.env.SALESDOC_ORDER_PREFIX = prefix;
    else delete process.env.SALESDOC_ORDER_PREFIX;

    const data = loadSalesDoc(`${ROOT}/${dealer.dir}`, dealer.branch);

    // 1) Mijoz kartasi: code_agent + ism → lokal agent
    const codeToUser = new Map<string, number>();
    for (const s of staff) {
      const uid = sdToUser.get(s.id);
      if (!uid || !s.code) continue;
      // bir kodga bir nechta SD odam — ism bo‘yicha allaqachon tanlangan
      if (!codeToUser.has(s.code)) codeToUser.set(s.code, uid);
    }
    for (const c of data.clients) {
      const code = (c.agentCode ?? "").trim().toUpperCase();
      if (!code) continue;
      let uid = codeToUser.get(code) ?? null;
      const wantName = normName(c.agentName ?? "");
      if (wantName) {
        const named = staff.find(
          (s) => s.code === code && normName(s.name) === wantName && sdToUser.has(s.id)
        );
        if (named) uid = sdToUser.get(named.id) ?? uid;
      }
      if (!uid) continue;
      const row = await prisma.client.findFirst({
        where: { tenant_id: TENANT, client_code: c.id.slice(0, 32), merged_into_client_id: null },
        select: { id: true, agent_id: true }
      });
      if (!row || row.agent_id === uid) continue;
      await prisma.client.update({ where: { id: row.id }, data: { agent_id: uid } });
      clientsUpdated += 1;
    }

    // 2) Zakazlar — sale-lines majority agent
    const wh = await prisma.warehouse.findFirst({
      where: { tenant_id: TENANT, code: dealer.whCode },
      select: { id: true }
    });
    if (wh) {
      const grouped = new Map<string, Array<{ agentId?: string }>>();
      for (const line of data.lines) {
        if (!line.orderId) continue;
        const list = grouped.get(line.orderId) ?? [];
        list.push({ agentId: line.agentId });
        grouped.set(line.orderId, list);
      }
      const byNumber = new Map<string, number>();
      for (const [sdId, lines] of grouped) {
        const { agentSdId } = majoritySalesDocStaffIds(lines);
        const uid = agentSdId ? sdToUser.get(agentSdId) : undefined;
        if (!uid) continue;
        byNumber.set(sdOrderNumber(sdId), uid);
      }
      const docs = await prisma.order.findMany({
        where: { tenant_id: TENANT, warehouse_id: wh.id },
        select: { id: true, number: true }
      });
      const ids: number[] = [];
      const aids: number[] = [];
      for (const d of docs) {
        const aid = byNumber.get(d.number);
        if (!aid) continue;
        ids.push(d.id);
        aids.push(aid);
      }
      for (let i = 0; i < ids.length; i += 2000) {
        const res = await prisma.$executeRaw`
          UPDATE orders AS o
          SET agent_id = v.agent
          FROM unnest(${ids.slice(i, i + 2000)}::int[], ${aids.slice(i, i + 2000)}::int[]) AS v(id, agent)
          WHERE o.id = v.id AND o.tenant_id = ${TENANT}
        `;
        ordersUpdated += Number(res);
      }
    }

    // 3) To‘lovlar — cash.agentId
    const desk = await prisma.cashDesk.findFirst({
      where: { tenant_id: TENANT, name: dealer.desk },
      select: { id: true }
    });
    if (desk) {
      const nums: string[] = [];
      const aids: number[] = [];
      for (const c of data.cash) {
        if (!c.id || c.sum <= 0) continue;
        const sd = (c.agentId ?? "").trim().toLowerCase();
        const uid = sd ? sdToUser.get(sd) : undefined;
        if (!uid) continue;
        nums.push(sdOrderNumber(c.id));
        aids.push(uid);
      }
      for (let i = 0; i < nums.length; i += 2000) {
        const res = await prisma.$executeRaw`
          UPDATE client_payments AS p
          SET ledger_agent_id = v.agent
          FROM unnest(${nums.slice(i, i + 2000)}::text[], ${aids.slice(i, i + 2000)}::int[]) AS v(num, agent)
          WHERE p.tenant_id = ${TENANT}
            AND p.cash_desk_id = ${desk.id}
            AND p.number = v.num
            AND p.deleted_at IS NULL
        `;
        paysUpdated += Number(res);
      }
    }
  }

  // 4) Fallback: hali bo‘sh zakaz/to‘lov → clients.agent_id
  orderFallback = Number(
    await prisma.$executeRaw`
      UPDATE orders o
      SET agent_id = c.agent_id
      FROM clients c
      WHERE o.tenant_id = ${TENANT}
        AND c.tenant_id = ${TENANT}
        AND o.client_id = c.id
        AND o.agent_id IS NULL
        AND c.agent_id IS NOT NULL
        AND c.merged_into_client_id IS NULL
    `
  );
  payFallback = Number(
    await prisma.$executeRaw`
      UPDATE client_payments p
      SET ledger_agent_id = c.agent_id
      FROM clients c
      WHERE p.tenant_id = ${TENANT}
        AND c.tenant_id = ${TENANT}
        AND p.client_id = c.id
        AND p.deleted_at IS NULL
        AND p.ledger_agent_id IS NULL
        AND c.agent_id IS NOT NULL
        AND c.merged_into_client_id IS NULL
    `
  );

  // 5) SVR: staff.supervisors → users.supervisor_user_id (PM* agentlar)
  let svrLinked = 0;
  for (const dealer of DEALERS) {
    const file = path.join(ROOT, dealer.dir, "08-xodim", "staff.json");
    if (!fs.existsSync(file)) continue;
    const raw = JSON.parse(fs.readFileSync(file, "utf8")) as {
      supervisors?: Array<{ id?: string; name?: string; agents?: string[] }>;
      agents?: Array<{ id?: string; code?: string; name?: string }>;
    };
    const staff = loadStaffAgents(dealer.dir);
    const sdToUser = buildSdIdToUserId(staff, agents);
    const svUsers = users.filter(
      (u) =>
        u.role === "supervisor" &&
        ((u.branch ?? "") === dealer.branch || (u.branch ?? "").toLowerCase().includes(dealer.branch.slice(0, 3).toLowerCase()))
    );
    for (const sv of raw.supervisors ?? []) {
      const svName = normName(String(sv.name ?? ""));
      const svLocal =
        users.find((u) => u.role === "supervisor" && normName(u.name ?? "") === svName)?.id ??
        svUsers.find((u) => normName(u.name ?? "") === svName)?.id;
      if (!svLocal) continue;
      for (const aid of sv.agents ?? []) {
        const uid = sdToUser.get(String(aid).trim().toLowerCase());
        if (!uid) continue;
        const res = await prisma.user.updateMany({
          where: { id: uid, tenant_id: TENANT, OR: [{ supervisor_user_id: null }, { supervisor_user_id: { not: svLocal } }] },
          data: { supervisor_user_id: svLocal }
        });
        svrLinked += res.count;
      }
    }
  }

  const gap = await prisma.$queryRaw<Array<{ no_agent: bigint; with_agent: bigint }>>`
    SELECT
      COUNT(*) FILTER (WHERE agent_id IS NULL)::bigint AS no_agent,
      COUNT(*) FILTER (WHERE agent_id IS NOT NULL)::bigint AS with_agent
    FROM clients
    WHERE tenant_id = ${TENANT} AND merged_into_client_id IS NULL AND is_active
  `;

  console.log(
    JSON.stringify(
      {
        clientsUpdated,
        ordersUpdated,
        paysUpdated,
        orderFallback,
        payFallback,
        svrLinked,
        clientsGap: {
          no_agent: Number(gap[0]?.no_agent ?? 0),
          with_agent: Number(gap[0]?.with_agent ?? 0)
        }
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
  .finally(() => prisma.$disconnect());
