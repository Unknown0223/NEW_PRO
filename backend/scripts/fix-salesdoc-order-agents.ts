/**
 * Sale-lines dagi agent/ekspeditorni lokal zakaz va to‘lovlarga yozadi.
 * npx tsx scripts/fix-salesdoc-order-agents.ts
 */
import { prisma } from "../src/config/database";
import {
  buildSalesDocAgentExpeditorMaps,
  majoritySalesDocStaffIds
} from "../src/modules/payments/salesdoc-staff-user-maps.pure";
import { salesDocMarkedOrderPrefix, sdOrderNumber } from "./lib/salesdoc-andijon-dates";
import { loadSalesDoc } from "./lib/salesdoc-andijon-load";

const TENANT = 1;
const ROOT = process.env.SALESDOC_PULL_ROOT?.trim() || "E:/salesdoc-pull";
const DEALERS = [
  { dir: "andijon", branch: "Andijon", dealerId: "1", code: "001" },
  { dir: "namangan", branch: "Namangan", dealerId: "2", code: "f2-WH" },
  { dir: "qoqon", branch: "Qoqon", dealerId: "5", code: "f5-WH" }
] as const;

async function main() {
  const users = await prisma.user.findMany({
    where: { tenant_id: TENANT },
    select: { id: true, code: true, role: true }
  });
  const maps = buildSalesDocAgentExpeditorMaps(users);
  let agentsFilled = 0;
  let expsFilled = 0;
  let payAgents = 0;

  for (const dealer of DEALERS) {
    const prefix = salesDocMarkedOrderPrefix(dealer.dealerId);
    if (prefix) process.env.SALESDOC_ORDER_PREFIX = prefix;
    else delete process.env.SALESDOC_ORDER_PREFIX;

    const data = loadSalesDoc(`${ROOT}/${dealer.dir}`, dealer.branch);
    const byNumber = new Map<string, { agent: number; exp: number }>();
    const grouped = new Map<string, Array<{ agentId?: string; expId?: string }>>();
    for (const line of data.lines) {
      if (!line.orderId) continue;
      const list = grouped.get(line.orderId) ?? [];
      list.push({ agentId: line.agentId, expId: line.expId });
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

    const docs = await prisma.order.findMany({
      where: {
        tenant_id: TENANT,
        warehouse_id: wh.id,
        OR: [{ agent_id: null }, { expeditor_user_id: null }]
      },
      select: { id: true, number: true, agent_id: true, expeditor_user_id: true }
    });
    const ids: number[] = [];
    const agentIds: number[] = [];
    const expIds: number[] = [];
    for (const doc of docs) {
      const hit = byNumber.get(doc.number);
      if (!hit) continue;
      const agent = doc.agent_id == null ? hit.agent : 0;
      const exp = doc.expeditor_user_id == null ? hit.exp : 0;
      if (!agent && !exp) continue;
      ids.push(doc.id);
      agentIds.push(agent);
      expIds.push(exp);
      if (agent) agentsFilled += 1;
      if (exp) expsFilled += 1;
    }
    for (let i = 0; i < ids.length; i += 2000) {
      await prisma.$executeRaw`
        UPDATE orders AS o
        SET agent_id = CASE WHEN v.agent <> 0 THEN v.agent ELSE o.agent_id END,
            expeditor_user_id = CASE WHEN v.exp <> 0 THEN v.exp ELSE o.expeditor_user_id END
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
            AND p.ledger_agent_id IS NULL
            AND v.agent <> 0
        `;
        payAgents += Number(res);
      }
    }

    console.log(
      JSON.stringify({
        branch: dealer.branch,
        docs: docs.length,
        orderWrites: ids.length,
        missedAgent: missed,
        mapAgents: maps.agentBySdId.size,
        mapExps: maps.expeditorBySdId.size
      })
    );
  }

  console.log(JSON.stringify({ agentsFilled, expsFilled, payAgents }));
  await prisma.$disconnect();
}

main().catch(async (err) => {
  console.error(err);
  await prisma.$disconnect();
  process.exit(1);
});
