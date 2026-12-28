/**
 * Andijon / Namangan / Qoqon: SD dublikat hodimlarni roster kodiga birlashtirish,
 * jarayonli (zakaz) yozuvni saqlash, orphan smart/SD slotlarni o‘chirish.
 *
 * npx tsx scripts/cleanup-andijon-namangan-qoqon-staff.ts
 * npx tsx scripts/cleanup-andijon-namangan-qoqon-staff.ts --dry
 */
import { PrismaClient } from "@prisma/client";
import { ANDIJON_NAMANGAN_STAFF_TARGETS } from "./lib/andijon-namangan-staff-roster.data";
import {
  isRosterStaffCode,
  planBranchStaffMerges,
  planOrphanBranchSlotCodes
} from "./lib/salesdoc-branch-staff-dedupe.pure";

const prisma = new PrismaClient();
const TENANT = 1;
const DRY = process.argv.includes("--dry");

const QOQON_CODES = [
  "PMQQ001",
  "PMQQ002",
  "PMQQ003",
  "PMQQ004",
  "PMQQ005",
  "PMQQ006",
  "QQEX001",
  "QQEX002",
  "QQEX003"
] as const;

const BRANCHES = [
  {
    name: "Andijon",
    codePrefixes: ["PMAND", "AND", "ANDEX", "ANEX", "SD-And", "SDU-"],
    rosterCodes: ANDIJON_NAMANGAN_STAFF_TARGETS.filter((t) => t.branch === "Andijon").map(
      (t) => t.code
    )
  },
  {
    name: "Namangan",
    codePrefixes: ["PMNAM", "NAM", "NAMEX", "SD-Nam"],
    rosterCodes: ANDIJON_NAMANGAN_STAFF_TARGETS.filter((t) => t.branch === "Namangan").map(
      (t) => t.code
    )
  },
  {
    name: "Qoqon",
    codePrefixes: ["PMQQ", "QQEX", "SD-Qoq", "f5-"],
    rosterCodes: [...QOQON_CODES]
  }
] as const;

async function remapUserRefs(fromId: number, toId: number): Promise<void> {
  await prisma.order.updateMany({
    where: { tenant_id: TENANT, agent_id: fromId },
    data: { agent_id: toId }
  });
  await prisma.order.updateMany({
    where: { tenant_id: TENANT, expeditor_user_id: fromId },
    data: { expeditor_user_id: toId }
  });
  await prisma.payment.updateMany({
    where: { tenant_id: TENANT, ledger_agent_id: fromId },
    data: { ledger_agent_id: toId }
  });
  await prisma.payment.updateMany({
    where: { tenant_id: TENANT, expeditor_user_id: fromId },
    data: { expeditor_user_id: toId }
  });
  await prisma.client.updateMany({
    where: { tenant_id: TENANT, agent_id: fromId },
    data: { agent_id: toId }
  });
  const fromAssign = await prisma.clientAgentAssignment.findMany({
    where: { agent_id: fromId },
    select: { id: true, client_id: true, slot: true }
  });
  for (const row of fromAssign) {
    const clash = await prisma.clientAgentAssignment.findFirst({
      where: { client_id: row.client_id, slot: row.slot, agent_id: toId },
      select: { id: true }
    });
    if (clash) await prisma.clientAgentAssignment.delete({ where: { id: row.id } });
    else await prisma.clientAgentAssignment.update({ where: { id: row.id }, data: { agent_id: toId } });
  }
  await prisma.clientAgentAssignment.updateMany({
    where: { expeditor_user_id: fromId },
    data: { expeditor_user_id: toId }
  });
  await prisma.user.updateMany({
    where: { tenant_id: TENANT, supervisor_user_id: fromId },
    data: { supervisor_user_id: toId }
  });
}

async function deactivateUser(id: number, tag: string): Promise<void> {
  await prisma.slotUserLink.updateMany({
    where: { tenant_id: TENANT, user_id: id, ended_at: null },
    data: { ended_at: new Date() }
  });
  await prisma.user.update({
    where: { id },
    data: {
      is_active: false,
      app_access: false,
      can_authorize: false,
      filter_visible: false,
      supervisor_user_id: null,
      login: `deleted_${tag}_${id}`.slice(0, 64),
      code: `DEL-${id}`.slice(0, 64),
      dismissed_at: new Date()
    }
  });
}

async function main() {
  const report: Record<string, unknown> = { dry: DRY, branches: {} };

  for (const branch of BRANCHES) {
    const users = await prisma.user.findMany({
      where: {
        tenant_id: TENANT,
        OR: [
          { branch: { contains: branch.name.slice(0, 4), mode: "insensitive" } },
          ...branch.codePrefixes.map((p) => ({ code: { startsWith: p } }))
        ]
      },
      select: {
        id: true,
        name: true,
        role: true,
        code: true,
        login: true,
        branch: true,
        is_active: true
      }
    });

    const scored = [];
    for (const u of users) {
      if ((u.code ?? "").startsWith("DEL-") || (u.login ?? "").startsWith("deleted_")) continue;
      if (!["agent", "expeditor", "supervisor", "operator"].includes(u.role ?? "")) continue;
      const orders = await prisma.order.count({
        where: {
          tenant_id: TENANT,
          OR: [{ agent_id: u.id }, { expeditor_user_id: u.id }]
        }
      });
      const clients = await prisma.client.count({
        where: { tenant_id: TENANT, agent_id: u.id, merged_into_client_id: null }
      });
      scored.push({
        id: u.id,
        name: u.name,
        code: u.code,
        isActive: Boolean(u.is_active),
        orders,
        clients
      });
    }

    const merges = planBranchStaffMerges(scored);
    let merged = 0;
    for (const m of merges) {
      for (const dropId of m.dropIds) {
        if (!DRY) {
          await remapUserRefs(dropId, m.keepId);
          await deactivateUser(dropId, branch.name.slice(0, 3).toLowerCase());
        }
        merged += 1;
      }
    }

    // Roster kodlarini qayta yoqish + nomlarni to‘g‘rilash (masalan NAMEX nofaol)
    let reactivated = 0;
    const rosterRows =
      branch.name === "Qoqon"
        ? []
        : ANDIJON_NAMANGAN_STAFF_TARGETS.filter((t) => t.branch === branch.name);
    for (const code of branch.rosterCodes) {
      const roster = rosterRows.find((t) => t.code === code);
      const u = await prisma.user.findFirst({
        where: { tenant_id: TENANT, code },
        select: { id: true, is_active: true, name: true }
      });
      if (!u) continue;
      const patch: {
        is_active?: boolean;
        app_access?: boolean;
        can_authorize?: boolean;
        filter_visible?: boolean;
        dismissed_at?: Date | null;
        branch?: string;
        name?: string;
      } = {};
      if (!u.is_active) {
        Object.assign(patch, {
          is_active: true,
          app_access: true,
          can_authorize: true,
          filter_visible: false,
          dismissed_at: null,
          branch: branch.name
        });
        reactivated += 1;
      }
      if (roster && u.name !== roster.name) patch.name = roster.name;
      if (Object.keys(patch).length && !DRY) {
        await prisma.user.update({ where: { id: u.id }, data: patch });
      }
    }

    // DEL-* hali faol bo‘lsa — o‘chirish (zakaz remap qilinmaydi — tarix saqlanadi)
    const staleDel = users.filter(
      (u) =>
        Boolean(u.is_active) &&
        ((u.code ?? "").startsWith("DEL-") || (u.login ?? "").startsWith("deleted_"))
    );
    for (const u of staleDel) {
      if (!DRY) {
        await prisma.user.update({
          where: { id: u.id },
          data: {
            is_active: false,
            app_access: false,
            can_authorize: false,
            filter_visible: false,
            dismissed_at: u.is_active ? new Date() : undefined
          }
        });
      }
    }

    // Import-only faol userlar (roster emas, dublikat emas) — nofaol
    const keepIds = new Set<number>();
    for (const code of branch.rosterCodes) {
      const u = await prisma.user.findFirst({
        where: { tenant_id: TENANT, code },
        select: { id: true }
      });
      if (u) keepIds.add(u.id);
    }
    for (const m of merges) keepIds.add(m.keepId);

    const mergedDropIds = new Set(merges.flatMap((m) => m.dropIds));
    let deactivatedImport = 0;
    for (const u of users) {
      if (keepIds.has(u.id) || mergedDropIds.has(u.id)) continue;
      if ((u.code ?? "").startsWith("DEL-") || (u.login ?? "").startsWith("deleted_")) continue;
      if (!u.is_active) continue;
      if (isRosterStaffCode(u.code)) continue;
      // SD/SDU import — nofaol; zakaz agent_id o‘zida qoladi (tarix)
      if (!DRY) await deactivateUser(u.id, branch.name.slice(0, 3).toLowerCase());
      deactivatedImport += 1;
    }

    const slots = await prisma.workSlot.findMany({
      where: {
        tenant_id: TENANT,
        deleted_at: null,
        OR: [
          { branch_code: { contains: branch.name.slice(0, 4), mode: "insensitive" } },
          ...branch.rosterCodes.map((c) => ({ slot_code: c })),
          ...branch.codePrefixes.map((p) => ({ slot_code: { startsWith: p } }))
        ]
      },
      select: { id: true, slot_code: true, label: true, is_active: true }
    });
    const orphanCodes = planOrphanBranchSlotCodes(
      slots.map((s) => ({ slot_code: s.slot_code, label: s.label })),
      new Set(branch.rosterCodes)
    );
    let slotsOff = 0;
    for (const code of orphanCodes) {
      const slot = slots.find((s) => s.slot_code === code);
      if (!slot || !slot.is_active) continue;
      if (!DRY) {
        await prisma.slotUserLink.updateMany({
          where: { tenant_id: TENANT, slot_id: slot.id, ended_at: null },
          data: { ended_at: new Date() }
        });
        await prisma.workSlot.update({
          where: { id: slot.id },
          data: { is_active: false }
        });
      }
      slotsOff += 1;
    }

    // Roster slotlarini yoqish
    let slotsOn = 0;
    for (const code of branch.rosterCodes) {
      const slot = await prisma.workSlot.findFirst({
        where: { tenant_id: TENANT, slot_code: code },
        select: { id: true, is_active: true }
      });
      if (!slot) continue;
      if (!slot.is_active) {
        if (!DRY) {
          await prisma.workSlot.update({
            where: { id: slot.id },
            data: { is_active: true, branch_code: branch.name }
          });
        }
        slotsOn += 1;
      }
    }

    report.branches = {
      ...(report.branches as object),
      [branch.name]: {
        usersScanned: users.length,
        merges: merges.map((m) => ({
          keepId: m.keepId,
          dropIds: m.dropIds,
          keep: scored.find((s) => s.id === m.keepId),
          drops: m.dropIds.map((id) => scored.find((s) => s.id === id))
        })),
        merged,
        reactivated,
        staleDelOff: staleDel.length,
        deactivatedImport,
        slotsOff,
        slotsOn,
        orphanCodes
      }
    };
  }

  console.log(JSON.stringify(report, null, 2));
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
