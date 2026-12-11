/**
 * So‘nggi N kun (default 60) ichida zakaz urgan agent/ekspeditorlarni
 * SalesDoc staff (shu jumladan noaktiv) dan topib aktiv + parol + ish joyiga bog‘laydi.
 * npx tsx scripts/activate-salesdoc-recent-order-staff.ts [days]
 */
import bcrypt from "bcryptjs";
import { prisma } from "../src/config/database";
import { loadSalesDoc } from "./lib/salesdoc-andijon-load";
import { openActiveStaff } from "./lib/salesdoc-marked-extra";
import {
  buildSalesDocAgentExpeditorMaps,
  majoritySalesDocStaffIds
} from "../src/modules/payments/salesdoc-staff-user-maps.pure";
import { isTombstonedStaffIdentity } from "../src/modules/staff/staff-tombstone.pure";

const TENANT = 1;
const ROOT = process.env.SALESDOC_PULL_ROOT?.trim() || "E:/salesdoc-pull";
const DAYS = Math.max(1, Number(process.argv[2] || process.env.SALESDOC_RECENT_DAYS || 60));
const PASSWORD = process.env.SALESDOC_STAFF_PASSWORD?.trim() || "unknown";

const ALL_DEALERS = [
  { dir: "andijon", branch: "Andijon", code: "001" },
  { dir: "namangan", branch: "Namangan", code: "f2-WH" },
  { dir: "qoqon", branch: "Qoqon", code: "f5-WH" }
] as const;
const only = (process.env.SALESDOC_ONLY ?? "").trim().toLowerCase();
const DEALERS = only
  ? ALL_DEALERS.filter((d) => d.dir === only || d.branch.toLowerCase() === only)
  : ALL_DEALERS;

async function main() {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - DAYS);
  const cutoffYmd = cutoff.toISOString().slice(0, 10);
  const hash = bcrypt.hashSync(PASSWORD, 8);
  const usersDb = await prisma.user.findMany({
    where: { tenant_id: TENANT },
    select: {
      id: true,
      code: true,
      login: true,
      role: true,
      branch: true,
      name: true,
      dismissed_at: true
    }
  });

  let activated = 0;
  let workplaces = 0;

  for (const dealer of DEALERS) {
    const data = loadSalesDoc(`${ROOT}/${dealer.dir}`, dealer.branch);
    const wh = await prisma.warehouse.findFirst({
      where: { tenant_id: TENANT, code: dealer.code },
      select: { id: true }
    });
    const desk = await prisma.cashDesk.findFirst({
      where: { tenant_id: TENANT, name: `${dealer.branch} Kassa` },
      select: { id: true }
    });
    if (!wh || !desk) {
      console.log(JSON.stringify({ branch: dealer.branch, missingWhOrDesk: true }));
      continue;
    }

    // Avval staff yaratilsin (noaktivlar ham openActiveStaff da bor)
    await openActiveStaff(prisma, dealer.branch, wh.id, desk.id, data);

    const recentAgentSd = new Set<string>();
    const recentExpSd = new Set<string>();
    const byOrder = new Map<string, Array<{ agentId?: string; expId?: string }>>();
    for (const line of data.lines) {
      if (!line.orderId || !line.date || line.date < cutoffYmd) continue;
      const list = byOrder.get(line.orderId) ?? [];
      list.push({ agentId: line.agentId, expId: line.expId });
      byOrder.set(line.orderId, list);
    }
    for (const lines of byOrder.values()) {
      const m = majoritySalesDocStaffIds(lines);
      if (m.agentSdId) recentAgentSd.add(m.agentSdId);
      if (m.expSdId) recentExpSd.add(m.expSdId);
    }

    const maps = buildSalesDocAgentExpeditorMaps(
      await prisma.user.findMany({
        where: { tenant_id: TENANT },
        select: { id: true, code: true, role: true, branch: true, name: true }
      }),
      dealer.branch
    );

    const wantIds = new Set<number>();
    for (const sd of recentAgentSd) {
      const id = maps.agentBySdId.get(sd);
      if (id) wantIds.add(id);
    }
    for (const sd of recentExpSd) {
      const id = maps.expeditorBySdId.get(sd);
      if (id) wantIds.add(id);
    }

    for (const uid of wantIds) {
      const before = usersDb.find((x) => x.id === uid) ??
        (await prisma.user.findFirst({
          where: { id: uid },
          select: { id: true, code: true, login: true, dismissed_at: true }
        }));
      if (
        before &&
        (isTombstonedStaffIdentity(before) || before.dismissed_at != null)
      ) {
        continue;
      }
      const u = await prisma.user.update({
        where: { id: uid },
        data: {
          is_active: true,
          app_access: true,
          can_authorize: true,
          must_change_password: false,
          password_hash: hash,
          warehouse_id: wh.id,
          branch: dealer.branch,
          dismissed_at: null
        }
      });
      activated += 1;
      const linked = await prisma.slotUserLink.findFirst({
        where: { tenant_id: TENANT, user_id: uid, ended_at: null },
        select: { slot_id: true }
      });
      if (linked) {
        await prisma.workSlot.update({
          where: { id: linked.slot_id },
          data: {
            is_active: true,
            warehouse_id: wh.id,
            branch_code: dealer.branch,
            cash_desk_id: desk.id
          }
        });
        workplaces += 1;
      }
      void u;
    }

    console.log(
      JSON.stringify({
        branch: dealer.branch,
        cutoffYmd,
        recentOrders: byOrder.size,
        recentAgents: recentAgentSd.size,
        recentExps: recentExpSd.size,
        activatedIds: wantIds.size
      })
    );
  }

  console.log(JSON.stringify({ days: DAYS, password: PASSWORD, activated, workplaces }));
  void usersDb;
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});
