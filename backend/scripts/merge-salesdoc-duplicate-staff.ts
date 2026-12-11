/**
 * Filial ichida bir xil agent/exp (katta/kichik yozuv) ni bitta userga birlashtiradi.
 * npx tsx scripts/merge-salesdoc-duplicate-staff.ts
 */
import { prisma } from "../src/config/database";
import { planSalesDocStaffMerges } from "../src/modules/payments/salesdoc-staff-user-maps.pure";

const TENANT = 1;

async function mergePair(keepId: number, dropId: number) {
  await prisma.order.updateMany({
    where: { tenant_id: TENANT, agent_id: dropId },
    data: { agent_id: keepId }
  });
  await prisma.order.updateMany({
    where: { tenant_id: TENANT, expeditor_user_id: dropId },
    data: { expeditor_user_id: keepId }
  });
  await prisma.payment.updateMany({
    where: { tenant_id: TENANT, ledger_agent_id: dropId },
    data: { ledger_agent_id: keepId }
  });
  await prisma.payment.updateMany({
    where: { tenant_id: TENANT, expeditor_user_id: dropId },
    data: { expeditor_user_id: keepId }
  });
  await prisma.client.updateMany({
    where: { tenant_id: TENANT, agent_id: dropId },
    data: { agent_id: keepId }
  });
  // Assignment: keepId allaqachon slotda bo‘lsa drop ni o‘chiramiz
  const dropAsg = await prisma.clientAgentAssignment.findMany({
    where: { tenant_id: TENANT, agent_id: dropId },
    select: { id: true, client_id: true, slot: true }
  });
  for (const row of dropAsg) {
    const clash = await prisma.clientAgentAssignment.findFirst({
      where: { client_id: row.client_id, agent_id: keepId },
      select: { id: true }
    });
    if (clash) {
      await prisma.clientAgentAssignment.delete({ where: { id: row.id } });
    } else {
      await prisma.clientAgentAssignment.update({
        where: { id: row.id },
        data: { agent_id: keepId }
      });
    }
  }
  await prisma.clientAgentAssignment.updateMany({
    where: { tenant_id: TENANT, expeditor_user_id: dropId },
    data: { expeditor_user_id: keepId }
  });
  // Slot link: drop ning faol linkini yopamiz
  await prisma.slotUserLink.updateMany({
    where: { tenant_id: TENANT, user_id: dropId, ended_at: null },
    data: { ended_at: new Date() }
  });
  await prisma.user.update({
    where: { id: dropId },
    data: { is_active: false, app_access: false }
  });
}

async function main() {
  const users = await prisma.user.findMany({
    where: {
      tenant_id: TENANT,
      role: { in: ["agent", "expeditor"] },
      is_active: true
    },
    select: { id: true, name: true, role: true, branch: true, code: true }
  });
  const byBranchRole = new Map<string, typeof users>();
  for (const u of users) {
    const key = `${(u.branch ?? "").toLowerCase()}|${u.role}`;
    const list = byBranchRole.get(key) ?? [];
    list.push(u);
    byBranchRole.set(key, list);
  }

  const pairs: Array<{ keepId: number; dropId: number; keep: string; drop: string; branch: string }> = [];
  for (const [key, list] of byBranchRole) {
    const scored = [];
    for (const u of list) {
      const clients = await prisma.client.count({ where: { tenant_id: TENANT, agent_id: u.id } });
      const orders = await prisma.order.count({ where: { tenant_id: TENANT, agent_id: u.id } });
      const mixedCase = u.name !== u.name.toUpperCase() && u.name !== u.name.toLowerCase() ? 10 : 0;
      scored.push({ id: u.id, name: u.name, score: clients * 1000 + orders + mixedCase });
    }
    for (const plan of planSalesDocStaffMerges(scored)) {
      const keep = list.find((u) => u.id === plan.keepId)!;
      for (const dropId of plan.dropIds) {
        const drop = list.find((u) => u.id === dropId)!;
        pairs.push({
          keepId: plan.keepId,
          dropId,
          keep: keep.name,
          drop: drop.name,
          branch: key
        });
      }
    }
  }

  console.log(JSON.stringify({ planned: pairs.length, pairs }, null, 2));
  for (const p of pairs) {
    await mergePair(p.keepId, p.dropId);
  }
  console.log(JSON.stringify({ merged: pairs.length }));
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});
