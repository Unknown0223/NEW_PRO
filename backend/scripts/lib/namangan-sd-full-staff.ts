/**
 * Namangan SD full: staff maps, expeditor/order/pay updates, card_net align + stats.
 */
import fs from "node:fs";
import path from "node:path";
import { Prisma } from "@prisma/client";
import { prisma } from "../../src/config/database";
import { loadClientBalanceView } from "../../src/modules/client-balances/client-balance-view";
import {
  buildSalesDocAgentExpeditorMaps,
  majoritySalesDocStaffIds
} from "../../src/modules/payments/salesdoc-staff-user-maps.pure";
import { planExcelCardNetAlignments } from "./salesdoc-excel-card-net-align.pure";
import { buildAgentCodeToUserId } from "./salesdoc-excel-agent-sync.pure";
import { sdOrderNumber } from "./salesdoc-andijon-dates";
import type { loadSalesDoc } from "./salesdoc-andijon-load";
import {
  majorityExpeditorByClient,
  planSdExpeditorRemaps,
  type ExpeditorRemapPlan
} from "./salesdoc-sd-reconcile.pure";

type SdData = ReturnType<typeof loadSalesDoc>;
type UserRow = {
  id: number;
  code: string | null;
  name: string | null;
  role: string | null;
  branch: string | null;
  is_active: boolean | null;
};

export function enrichNamanganStaffMaps(
  root: string,
  label: string,
  users: UserRow[]
): {
  agentBySdId: Map<string, number>;
  expeditorBySdId: Map<string, number>;
} {
  const { agentBySdId, expeditorBySdId } = buildSalesDocAgentExpeditorMaps(
    users,
    label
  );
  const staffFile = path.join(root, "08-xodim", "staff.json");
  if (!fs.existsSync(staffFile)) return { agentBySdId, expeditorBySdId };
  const raw = JSON.parse(fs.readFileSync(staffFile, "utf8")) as {
    agents?: Array<{ id?: string; name?: string }>;
    expeditors?: Array<{ id?: string; name?: string }>;
  };
  const byName = new Map<string, number>();
  for (const u of users) {
    const n = (u.name ?? "").trim().toLowerCase();
    if (!n || byName.has(n)) continue;
    if (u.role === "expeditor" || u.role === "agent") byName.set(n, u.id);
  }
  for (const a of raw.expeditors ?? []) {
    const id = String(a.id ?? "")
      .trim()
      .toLowerCase();
    const name = String(a.name ?? "")
      .trim()
      .toLowerCase();
    if (!id || expeditorBySdId.has(id)) continue;
    const uid = byName.get(name);
    if (uid) expeditorBySdId.set(id, uid);
  }
  for (const a of raw.agents ?? []) {
    const id = String(a.id ?? "")
      .trim()
      .toLowerCase();
    const name = String(a.name ?? "")
      .trim()
      .toLowerCase();
    if (!id || agentBySdId.has(id)) continue;
    const uid = byName.get(name);
    if (uid) agentBySdId.set(id, uid);
  }
  return { agentBySdId, expeditorBySdId };
}

export async function applyNamanganStaffAndAlign(opts: {
  tenant: number;
  apply: boolean;
  note: string;
  alignPrefix: string;
  deskName: string;
  coverage: string;
  root: string;
  label: string;
  data: SdData;
  users: UserRow[];
  clients: Array<{ id: number; client_code: string | null; agent_id: number | null }>;
  clientByCode: Map<string, Array<{ id: number; agentId: number | null }>>;
  clientIds: number[];
  sdRows: Array<{ code: string; sd: number; agentCode: string }>;
  sdOrderNums: Set<string>;
  delivered: Array<{
    id: number;
    number: string;
    agent_id: number | null;
    expeditor_user_id: number | null;
  }>;
  agentPlan: Array<{ clientId: number; toAgentId: number }>;
}): Promise<{
  expPlan: ExpeditorRemapPlan[];
  orderStaffUpdated: number;
  payAgentUpdated: number;
  alignPlanLen: number;
  finalMis: number;
  storedMis: number;
  agentMis: number;
  worst: Array<Record<string, unknown>>;
}> {
  const {
    tenant: TENANT,
    apply: APPLY,
    note: NOTE,
    alignPrefix: ALIGN,
    deskName: DESK_NAME,
    coverage,
    root,
    label: LABEL,
    data,
    users,
    clients,
    clientByCode,
    clientIds,
    sdRows,
    sdOrderNums,
    delivered,
    agentPlan
  } = opts;

  const { agentBySdId, expeditorBySdId } = enrichNamanganStaffMaps(
    root,
    LABEL,
    users
  );
  const expVotes = majorityExpeditorByClient(
    data.lines.map((l) => ({ clientId: l.clientId, expId: l.expId }))
  );
  const assigns = await prisma.clientAgentAssignment.findMany({
    where: { tenant_id: TENANT, client_id: { in: clientIds }, slot: 1 },
    select: { client_id: true, expeditor_user_id: true }
  });
  const expPlan = planSdExpeditorRemaps(
    expVotes,
    new Map(
      [...clientByCode.entries()].map(([k, v]) => [
        k,
        v.map((x) => ({ id: x.id }))
      ])
    ),
    expeditorBySdId,
    new Map(assigns.map((a) => [a.client_id, a.expeditor_user_id]))
  );
  if (APPLY) {
    for (const p of expPlan) {
      const agentId =
        agentPlan.find((a) => a.clientId === p.clientId)?.toAgentId ??
        clients.find((c) => c.id === p.clientId)?.agent_id ??
        null;
      await prisma.clientAgentAssignment.upsert({
        where: { client_id_slot: { client_id: p.clientId, slot: 1 } },
        create: {
          tenant_id: TENANT,
          client_id: p.clientId,
          slot: 1,
          agent_id: agentId,
          expeditor_user_id: p.toExpeditorId,
          auto_assign_status: "assigned",
          lock_type: "none"
        },
        update: {
          expeditor_user_id: p.toExpeditorId,
          ...(agentId != null ? { agent_id: agentId } : {})
        }
      });
    }
  }

  const grouped = new Map<string, Array<{ agentId?: string; expId?: string }>>();
  for (const line of data.lines) {
    if (!line.orderId) continue;
    const list = grouped.get(line.orderId) ?? [];
    list.push({ agentId: line.agentId, expId: line.expId });
    grouped.set(line.orderId, list);
  }
  const staffByNumber = new Map<
    string,
    { agentId: number | null; expId: number | null }
  >();
  for (const [sdId, lines] of grouped) {
    const { agentSdId, expSdId } = majoritySalesDocStaffIds(lines);
    staffByNumber.set(sdOrderNumber(sdId), {
      agentId: agentSdId ? (agentBySdId.get(agentSdId) ?? null) : null,
      expId: expSdId ? (expeditorBySdId.get(expSdId) ?? null) : null
    });
  }
  let orderStaffUpdated = 0;
  if (APPLY) {
    for (const o of delivered) {
      if (!sdOrderNums.has(o.number)) continue;
      const want = staffByNumber.get(o.number);
      if (!want) continue;
      const dataPatch: { agent_id?: number; expeditor_user_id?: number } = {};
      if (want.agentId != null && o.agent_id !== want.agentId) {
        dataPatch.agent_id = want.agentId;
      }
      if (want.expId != null && o.expeditor_user_id !== want.expId) {
        dataPatch.expeditor_user_id = want.expId;
      }
      if (!Object.keys(dataPatch).length) continue;
      await prisma.order.update({ where: { id: o.id }, data: dataPatch });
      orderStaffUpdated += 1;
    }
  }

  const desk = await prisma.cashDesk.findFirst({
    where: { tenant_id: TENANT, name: DESK_NAME },
    select: { id: true }
  });
  let payAgentUpdated = 0;
  if (desk && APPLY) {
    const nums: string[] = [];
    const aids: number[] = [];
    for (const c of data.cash) {
      if (!c.id || c.sum <= 0) continue;
      const sd = (c.agentId ?? "").trim().toLowerCase();
      const uid = sd ? agentBySdId.get(sd) : undefined;
      if (!uid) continue;
      nums.push(sdOrderNumber(c.id));
      aids.push(uid);
    }
    for (let i = 0; i < nums.length; i += 2000) {
      const res = await prisma.$executeRaw`
        UPDATE client_payments AS p
        SET ledger_agent_id = v.agent
        FROM unnest(${nums.slice(i, i + 2000)}::text[], ${aids.slice(
          i,
          i + 2000
        )}::int[]) AS v(num, agent)
        WHERE p.tenant_id = ${TENANT}
          AND p.cash_desk_id = ${desk.id}
          AND p.number = v.num
          AND p.deleted_at IS NULL
          AND (p.ledger_agent_id IS DISTINCT FROM v.agent)
      `;
      payAgentUpdated += Number(res);
    }
  }

  const cardNet = await loadClientBalanceView(TENANT, clientIds, "card_net");
  const alignPlan = planExcelCardNetAlignments(
    clients.map((c) => ({
      clientId: c.id,
      clientCode: c.client_code!,
      excel: sdRows.find((r) => r.code === c.client_code)?.sd ?? 0,
      cardNet: Number(cardNet.get(c.id) ?? 0)
    })),
    ALIGN
  );
  const alignAt = new Date(`${coverage}T18:59:00.000Z`);
  if (APPLY) {
    for (const a of alignPlan) {
      const existing = await prisma.payment.findFirst({
        where: {
          tenant_id: TENANT,
          number: a.number,
          client_id: a.clientId,
          deleted_at: null
        },
        select: { id: true }
      });
      const payData = {
        amount: new Prisma.Decimal(a.amount.toFixed(2)),
        entry_kind: a.entryKind,
        payment_type:
          a.entryKind === "payment" ? "SD выравнивание" : "SD расход",
        note: `${NOTE}: card_net → SD karta`,
        workflow_status: "confirmed",
        paid_at: alignAt,
        confirmed_at: alignAt,
        source_created_by: "Namangan SD full reconcile"
      };
      if (existing) {
        await prisma.payment.update({ where: { id: existing.id }, data: payData });
      } else {
        await prisma.payment.create({
          data: {
            tenant_id: TENANT,
            client_id: a.clientId,
            number: a.number,
            ...payData
          }
        });
      }
    }
  }

  const cardNet2 = await loadClientBalanceView(TENANT, clientIds, "card_net");
  const stored = await loadClientBalanceView(TENANT, clientIds, "stored_card");
  let finalMis = 0;
  let storedMis = 0;
  let agentMis = 0;
  const worst: Array<Record<string, unknown>> = [];
  const agentByCodeFinal = buildAgentCodeToUserId(users);
  for (const c of clients) {
    const row = sdRows.find((r) => r.code === c.client_code);
    const ex = row?.sd ?? 0;
    const net = Number(cardNet2.get(c.id) ?? 0);
    const d = Math.round((net - ex) * 100) / 100;
    if (Math.abs(d) >= 1) {
      finalMis += 1;
      if (worst.length < 12) {
        worst.push({ code: c.client_code, sd: ex, card_net: net, delta: d });
      }
    }
    const st = Number(stored.get(c.id) ?? 0);
    if (Math.abs(Math.round((st - ex) * 100) / 100) >= 1) storedMis += 1;
    if (!APPLY && row?.agentCode) {
      const wantId = agentByCodeFinal.get(row.agentCode);
      if (wantId != null && c.agent_id !== wantId) agentMis += 1;
    }
  }
  if (APPLY) {
    const after = await prisma.client.findMany({
      where: { id: { in: clientIds } },
      select: { id: true, client_code: true, agent_id: true }
    });
    agentMis = 0;
    for (const c of after) {
      const row = sdRows.find((r) => r.code === c.client_code);
      if (!row?.agentCode) continue;
      const wantId = agentByCodeFinal.get(row.agentCode);
      if (wantId != null && c.agent_id !== wantId) agentMis += 1;
    }
  }

  return {
    expPlan,
    orderStaffUpdated,
    payAgentUpdated,
    alignPlanLen: alignPlan.length,
    finalMis,
    storedMis,
    agentMis,
    worst
  };
}
