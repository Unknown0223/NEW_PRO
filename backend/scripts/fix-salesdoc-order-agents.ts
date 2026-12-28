/**
 * Sale-lines dagi agent/ekspeditorni filial bo‘yicha qayta yozadi + bitta ish joyi.
 * npx tsx scripts/fix-salesdoc-order-agents.ts
 */
import { prisma } from "../src/config/database";
import {
  buildSalesDocAgentExpeditorMaps,
  buildSalesDocAgentSpans,
  isSequentialAgentSpans,
  majoritySalesDocStaffIds,
  pickWorkplaceAgentId
} from "../src/modules/payments/salesdoc-staff-user-maps.pure";
import { salesDocMarkedOrderPrefix, sdOrderNumber } from "./lib/salesdoc-andijon-dates";
import { loadSalesDoc } from "./lib/salesdoc-andijon-load";

const TENANT = 1;
const ROOT = process.env.SALESDOC_PULL_ROOT?.trim() || "E:/salesdoc-pull";
const ALL_DEALERS = [
  { dir: "andijon", branch: "Andijon", dealerId: "1", code: "001" },
  { dir: "namangan", branch: "Namangan", dealerId: "2", code: "f2-WH" },
  { dir: "qoqon", branch: "Qoqon", dealerId: "5", code: "f5-WH" }
] as const;
const only = (process.env.SALESDOC_ONLY ?? "").trim().toLowerCase();
const DEALERS = only
  ? ALL_DEALERS.filter((d) => d.dir === only || d.branch.toLowerCase() === only)
  : ALL_DEALERS;

async function main() {
  const users = await prisma.user.findMany({
    where: { tenant_id: TENANT },
    select: { id: true, code: true, role: true, branch: true, name: true }
  });
  let agentsFilled = 0;
  let expsFilled = 0;
  let payAgents = 0;
  let workplaces = 0;

  for (const dealer of DEALERS) {
    const prefix = salesDocMarkedOrderPrefix(dealer.dealerId);
    if (prefix) process.env.SALESDOC_ORDER_PREFIX = prefix;
    else delete process.env.SALESDOC_ORDER_PREFIX;

    const maps = buildSalesDocAgentExpeditorMaps(users, dealer.branch);
    const data = loadSalesDoc(`${ROOT}/${dealer.dir}`, dealer.branch);
    const byNumber = new Map<string, { agent: number; exp: number }>();
    const grouped = new Map<string, Array<{ agentId?: string; expId?: string; date?: string }>>();
    for (const line of data.lines) {
      if (!line.orderId) continue;
      const list = grouped.get(line.orderId) ?? [];
      list.push({ agentId: line.agentId, expId: line.expId, date: line.date });
      grouped.set(line.orderId, list);
    }
    let missed = 0;
    for (const [sdId, lines] of grouped) {
      const { agentSdId, expSdId } = majoritySalesDocStaffIds(lines);
      const agent = agentSdId ? maps.agentBySdId.get(agentSdId) ?? 0 : 0;
      const exp = expSdId ? maps.expeditorBySdId.get(expSdId) ?? 0 : 0;
      if (agentSdId && !agent) missed += 1;
      if (!agent && !exp) continue;
      byNumber.set(sdOrderNumber(sdId), { agent, exp });
    }

    const wh = await prisma.warehouse.findFirst({
      where: { tenant_id: TENANT, code: dealer.code },
      select: { id: true }
    });
    if (!wh) {
      console.log(`${dealer.dir} warehouse yo‘q`);
      continue;
    }

    // Filial ichidagi barcha zakazlarni qayta yozamiz (oldingi cross-branch xato tuzatiladi)
    const docs = await prisma.order.findMany({
      where: { tenant_id: TENANT, warehouse_id: wh.id },
      select: { id: true, number: true, client_id: true, created_at: true }
    });
    const ids: number[] = [];
    const agentIds: number[] = [];
    const expIds: number[] = [];
    const timelineByClient = new Map<number, Array<{ agentId: number | null; day: string }>>();
    for (const doc of docs) {
      const hit = byNumber.get(doc.number);
      if (!hit) continue;
      ids.push(doc.id);
      agentIds.push(hit.agent);
      expIds.push(hit.exp);
      if (hit.agent) agentsFilled += 1;
      if (hit.exp) expsFilled += 1;
      const day = doc.created_at.toISOString().slice(0, 10);
      const list = timelineByClient.get(doc.client_id) ?? [];
      list.push({ agentId: hit.agent || null, day });
      timelineByClient.set(doc.client_id, list);
    }
    for (let i = 0; i < ids.length; i += 2000) {
      await prisma.$executeRaw`
        UPDATE orders AS o
        SET agent_id = CASE WHEN v.agent <> 0 THEN v.agent ELSE NULL END,
            expeditor_user_id = CASE WHEN v.exp <> 0 THEN v.exp ELSE NULL END
        FROM unnest(${ids.slice(i, i + 2000)}::int[], ${agentIds.slice(i, i + 2000)}::int[], ${expIds.slice(i, i + 2000)}::int[]) AS v(id, agent, exp)
        WHERE o.id = v.id AND o.tenant_id = ${TENANT}
      `;
    }

    const desk = await prisma.cashDesk.findFirst({
      where: { tenant_id: TENANT, name: `${dealer.branch} Kassa` },
      select: { id: true }
    });
    if (desk) {
      const payNums: string[] = [];
      const payAgentsIds: number[] = [];
      for (const c of data.cash) {
        if (!c.id || c.sum <= 0) continue;
        const agentSd = (c.agentId ?? "").trim().toLowerCase();
        const agent = agentSd ? maps.agentBySdId.get(agentSd) ?? 0 : 0;
        if (!agent) continue;
        payNums.push(sdOrderNumber(c.id));
        payAgentsIds.push(agent);
      }
      for (let i = 0; i < payNums.length; i += 2000) {
        const nums = payNums.slice(i, i + 2000);
        const aids = payAgentsIds.slice(i, i + 2000);
        const res = await prisma.$executeRaw`
          UPDATE client_payments AS p
          SET ledger_agent_id = v.agent
          FROM unnest(${nums}::text[], ${aids}::int[]) AS v(num, agent)
          WHERE p.tenant_id = ${TENANT}
            AND p.cash_desk_id = ${desk.id}
            AND p.number = v.num
            AND p.deleted_at IS NULL
            AND v.agent <> 0
        `;
        payAgents += Number(res);
      }
    }

    // Ketma-ket agent → bitta ish joyi (oxirgi); parallel → har agentga slot
    let sequentialClients = 0;
    let parallelClients = 0;
    for (const [clientId, rows] of timelineByClient) {
      const spans = buildSalesDocAgentSpans(rows);
      if (!spans.length) continue;
      const sequential = isSequentialAgentSpans(spans) || spans.length === 1;
      const agentIds = sequential
        ? ([pickWorkplaceAgentId(spans)].filter(Boolean) as number[])
        : spans.map((s) => s.agentId);
      if (!agentIds.length) continue;
      if (sequential) sequentialClients += 1;
      else parallelClients += 1;

      await prisma.client.update({
        where: { id: clientId },
        data: { agent_id: agentIds[0] ?? null }
      });
      await prisma.clientAgentAssignment.deleteMany({
        where: { tenant_id: TENANT, client_id: clientId }
      });
      let slot = 1;
      for (const uid of agentIds) {
        const slotLink = await prisma.slotUserLink.findFirst({
          where: { tenant_id: TENANT, user_id: uid, ended_at: null },
          select: { slot_id: true }
        });
        await prisma.clientAgentAssignment.create({
          data: {
            tenant_id: TENANT,
            client_id: clientId,
            slot,
            agent_id: uid,
            work_slot_id: slotLink?.slot_id ?? null,
            auto_assign_status: "assigned",
            lock_type: "none"
          }
        });
        slot += 1;
        workplaces += 1;
      }
    }

    // SalesDoc kartasidagi joriy agent (PM*) — faqat asosiy slot/client.agent_id
    let fromCard = 0;
    for (const c of data.clients) {
      const code = (c.agentCode ?? "").trim();
      if (!code) continue;
      const staffHit = data.staff.agents.find((a) => (a.code ?? "").trim() === code);
      const sdId = (staffHit?.id ?? "").toLowerCase();
      const uid = sdId ? maps.agentBySdId.get(sdId) : undefined;
      if (!uid) continue;
      const clientRow = await prisma.client.findFirst({
        where: { tenant_id: TENANT, client_code: c.id.slice(0, 32) },
        select: { id: true }
      });
      if (!clientRow) continue;
      const slotLink = await prisma.slotUserLink.findFirst({
        where: { tenant_id: TENANT, user_id: uid, ended_at: null },
        select: { slot_id: true }
      });
      await prisma.client.update({ where: { id: clientRow.id }, data: { agent_id: uid } });
      await prisma.clientAgentAssignment.upsert({
        where: { client_id_slot: { client_id: clientRow.id, slot: 1 } },
        create: {
          tenant_id: TENANT,
          client_id: clientRow.id,
          slot: 1,
          agent_id: uid,
          work_slot_id: slotLink?.slot_id ?? null,
          auto_assign_status: "assigned",
          lock_type: "none"
        },
        update: {
          agent_id: uid,
          work_slot_id: slotLink?.slot_id ?? null,
          auto_assign_status: "assigned"
        }
      });
      fromCard += 1;
    }

    console.log(
      JSON.stringify({
        branch: dealer.branch,
        docs: docs.length,
        orderWrites: ids.length,
        missedAgent: missed,
        mapAgents: maps.agentBySdId.size,
        mapExps: maps.expeditorBySdId.size,
        sequentialClients,
        parallelClients,
        fromCard
      })
    );
  }

  console.log(JSON.stringify({ agentsFilled, expsFilled, payAgents, workplaces }));
  await prisma.$disconnect();
}

main().catch(async (err) => {
  console.error(err);
  await prisma.$disconnect();
  process.exit(1);
});
