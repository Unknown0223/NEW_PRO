/**
 * Andijon + Namangan hodimlarni rasmdagi rosterga moslash.
 * npx tsx scripts/fix-andijon-namangan-staff-roster.ts
 */
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import {
  ANDIJON_NAMANGAN_STAFF_TARGETS,
  staffNameMatches,
  type StaffRosterTarget
} from "./lib/andijon-namangan-staff-roster.data";

const prisma = new PrismaClient();
const TENANT = 1;
const TARGETS = ANDIJON_NAMANGAN_STAFF_TARGETS;
const ANDIJON_PASSWORD = process.env.ANDIJON_STAFF_PASSWORD?.trim() || "andijon";
const NAMANGAN_PASSWORD = process.env.NAMANGAN_STAFF_PASSWORD?.trim() || "namangan";

function passwordFor(branch: "Andijon" | "Namangan"): string {
  return branch === "Andijon" ? ANDIJON_PASSWORD : NAMANGAN_PASSWORD;
}

function branchWarehouseCode(branch: "Andijon" | "Namangan"): string {
  return branch === "Andijon" ? "001" : "f2-WH";
}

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
  // Unique (client_id, slot): keepdagi slot bilan to‘qnashsa — drop qatorini o‘chiramiz
  const fromAssign = await prisma.clientAgentAssignment.findMany({
    where: { agent_id: fromId },
    select: { id: true, client_id: true, slot: true }
  });
  for (const row of fromAssign) {
    const clash = await prisma.clientAgentAssignment.findFirst({
      where: { client_id: row.client_id, slot: row.slot, agent_id: toId },
      select: { id: true }
    });
    if (clash) {
      await prisma.clientAgentAssignment.delete({ where: { id: row.id } });
    } else {
      await prisma.clientAgentAssignment.update({
        where: { id: row.id },
        data: { agent_id: toId }
      });
    }
  }
  await prisma.clientAgentAssignment.updateMany({
    where: { expeditor_user_id: fromId },
    data: { expeditor_user_id: toId }
  });
}

async function upsertWorkSlot(
  t: StaffRosterTarget,
  userId: number,
  warehouseId: number,
  cashDeskId: number | null
): Promise<number> {
  const slotCode = t.code.slice(0, 32);
  const slot = await prisma.workSlot.upsert({
    where: { tenant_id_slot_code: { tenant_id: TENANT, slot_code: slotCode } },
    create: {
      tenant_id: TENANT,
      slot_code: slotCode,
      label: t.name.slice(0, 120),
      branch_code: t.branch,
      branch_codes: [t.branch],
      slot_type: t.role,
      is_active: true,
      warehouse_id: warehouseId,
      warehouse_ids: [warehouseId],
      cash_desk_id: cashDeskId,
      cash_desk_ids: cashDeskId ? [cashDeskId] : []
    },
      update: {
      label: t.name.slice(0, 120),
      is_active: true,
      branch_code: t.branch,
      branch_codes: [t.branch],
      warehouse_id: warehouseId,
      warehouse_ids: [warehouseId],
      cash_desk_id: cashDeskId,
      cash_desk_ids: cashDeskId ? [cashDeskId] : [],
      slot_type: t.role
    }
  });
  await prisma.slotUserLink.updateMany({
    where: {
      tenant_id: TENANT,
      ended_at: null,
      OR: [{ slot_id: slot.id }, { user_id: userId }]
    },
    data: { ended_at: new Date() }
  });
  await prisma.slotUserLink.create({
    data: { tenant_id: TENANT, slot_id: slot.id, user_id: userId }
  });
  return slot.id;
}

async function main() {
  const branches = ["Andijon", "Namangan"] as const;
  const keepIds = new Set<number>();
  const report: Array<Record<string, unknown>> = [];
  const keepByCode = new Map<string, number>();

  for (const branch of branches) {
    const wh = await prisma.warehouse.findFirst({
      where: {
        tenant_id: TENANT,
        OR: [{ code: branchWarehouseCode(branch) }, { name: branch }]
      },
      select: { id: true }
    });
    if (!wh) throw new Error(`${branch} ombori topilmadi`);
    const desk = await prisma.cashDesk.findFirst({
      where: { tenant_id: TENANT, name: `${branch} Kassa` },
      select: { id: true }
    });
    const hash = bcrypt.hashSync(passwordFor(branch), 8);

    const branchUsers = await prisma.user.findMany({
      where: {
        tenant_id: TENANT,
        OR: [
          { branch: { equals: branch, mode: "insensitive" } },
          ...(branch === "Andijon"
            ? [{ code: { startsWith: "PMAND" } }, { code: { startsWith: "SD-And" } }]
            : [
                { code: { startsWith: "PMNAM" } },
                { code: { startsWith: "SD-Nam" } },
                { code: { startsWith: "d0_" } }
              ])
        ]
      },
      select: { id: true, login: true, name: true, role: true, code: true, phone: true }
    });

    for (const u of branchUsers) {
      await prisma.user.update({
        where: { id: u.id },
        data: {
          code: `TMP-${branch.slice(0, 3).toUpperCase()}-${u.id}`.slice(0, 64),
          login: `tmp_${branch.slice(0, 3).toLowerCase()}_${u.id}`.slice(0, 64)
        }
      });
      u.code = `TMP-${branch.slice(0, 3).toUpperCase()}-${u.id}`.slice(0, 64);
      u.login = `tmp_${branch.slice(0, 3).toLowerCase()}_${u.id}`.slice(0, 64);
    }

    const branchTargets = TARGETS.filter((t) => t.branch === branch);
    const agentSlotIds: number[] = [];

    for (const t of branchTargets) {
      const roleRow = await prisma.role.upsert({
        where: { tenant_id_key: { tenant_id: TENANT, key: t.role } },
        create: { tenant_id: TENANT, key: t.role, name: t.role, is_system: true },
        update: {}
      });

      const candidates = branchUsers.filter((u) => {
        if (keepIds.has(u.id)) return false;
        if (String(u.code ?? "").startsWith("DEL-")) return false;
        if (String(u.login ?? "").startsWith("deleted_")) return false;
        return staffNameMatches(u.name, t.nameMatchers);
      });

      let user: (typeof branchUsers)[number] | null = null;
      if (candidates.length === 1) user = candidates[0]!;
      else if (candidates.length > 1) {
        const scored = await Promise.all(
          candidates.map(async (c) => ({
            c,
            clients:
              t.role === "agent"
                ? await prisma.client.count({
                    where: { tenant_id: TENANT, agent_id: c.id, merged_into_client_id: null }
                  })
                : 0
          }))
        );
        scored.sort((a, b) => b.clients - a.clients);
        user = scored[0]!.c;
      }

      if (!user) {
        const loginTaken = await prisma.user.findFirst({
          where: { tenant_id: TENANT, login: t.login },
          select: { id: true }
        });
        const login = loginTaken ? `${branch.slice(0, 3).toLowerCase()}-${t.login}` : t.login;
        user = await prisma.user.create({
          data: {
            tenant_id: TENANT,
            name: t.name,
            login,
            password_hash: hash,
            role: t.role,
            code: t.code,
            branch,
            phone: t.phone || null,
            is_active: true,
            app_access: true,
            can_authorize: true,
            warehouse_id: wh.id,
            must_change_password: false
          }
        });
        branchUsers.push(user);
        report.push({ action: "create", branch, code: t.code, login, id: user.id });
      } else {
        const clash = await prisma.user.findFirst({
          where: { tenant_id: TENANT, login: t.login, NOT: { id: user.id } },
          select: { id: true }
        });
        const login = clash ? `${t.login}_${user.id}` : t.login;
        user = await prisma.user.update({
          where: { id: user.id },
          data: {
            name: t.name,
            login,
            password_hash: hash,
            role: t.role,
            code: t.code,
            branch,
            phone: t.phone || user.phone || null,
            is_active: true,
            app_access: true,
            can_authorize: true,
            warehouse_id: wh.id,
            must_change_password: false,
            filter_visible: false,
            dismissed_at: null
          }
        });
        report.push({ action: "update", branch, code: t.code, login, id: user.id });
      }

      keepIds.add(user.id);
      keepByCode.set(t.code, user.id);
      await prisma.userRole.upsert({
        where: { user_id_role_id: { user_id: user.id, role_id: roleRow.id } },
        create: { user_id: user.id, role_id: roleRow.id },
        update: {}
      });
      const slotId = await upsertWorkSlot(t, user.id, wh.id, desk?.id ?? null);
      if (t.role === "agent") agentSlotIds.push(slotId);
    }

    for (const t of branchTargets.filter((x) => x.role === "agent" && x.supervisorLogin)) {
      const agentId = keepByCode.get(t.code);
      const svr = await prisma.user.findFirst({
        where: { tenant_id: TENANT, login: t.supervisorLogin!, branch },
        select: { id: true }
      });
      if (agentId && svr) {
        await prisma.user.update({
          where: { id: agentId },
          data: { supervisor_user_id: svr.id }
        });
      }
    }

    for (const t of branchTargets.filter((x) => x.role === "supervisor")) {
      const supervisedCodes = branchTargets
        .filter((a) => a.role === "agent" && a.supervisorLogin === t.login)
        .map((a) => a.code);
      const slots = await prisma.workSlot.findMany({
        where: { tenant_id: TENANT, slot_code: { in: supervisedCodes } },
        select: { id: true }
      });
      const svrSlot = await prisma.workSlot.findFirst({
        where: { tenant_id: TENANT, slot_code: t.code },
        select: { id: true }
      });
      if (svrSlot) {
        await prisma.workSlot.update({
          where: { id: svrSlot.id },
          data: { supervisee_agent_slot_ids: slots.map((s) => s.id), is_active: true }
        });
      }
    }

    const drop = branchUsers.filter((u) => !keepIds.has(u.id));
    const vacantId = keepByCode.get(branch === "Andijon" ? "PMAND001" : "PMNAM007");
    let remapped = 0;
    for (const d of drop) {
      const matched = branchTargets.find((t) => staffNameMatches(d.name, t.nameMatchers));
      const keepId = matched ? keepByCode.get(matched.code) : vacantId;
      if (keepId) {
        await remapUserRefs(d.id, keepId);
        remapped += 1;
      }
      await prisma.user.updateMany({
        where: { tenant_id: TENANT, supervisor_user_id: d.id },
        data: { supervisor_user_id: null }
      });
      await prisma.slotUserLink.updateMany({
        where: { tenant_id: TENANT, user_id: d.id, ended_at: null },
        data: { ended_at: new Date() }
      });
      await prisma.user.update({
        where: { id: d.id },
        data: {
          is_active: false,
          app_access: false,
          can_authorize: false,
          filter_visible: false,
          supervisor_user_id: null,
          login: `deleted_${branch.slice(0, 3).toLowerCase()}_${d.id}`.slice(0, 64),
          code: `DEL-${d.id}`.slice(0, 64),
          dismissed_at: new Date()
        }
      });
    }
    report.push({
      branch,
      deactivated: drop.length,
      remapped,
      keep: branchTargets.length,
      agentSlots: agentSlotIds.length
    });
  }

  console.log(
    JSON.stringify(
      {
        keep: report.filter((r) => r.action),
        summary: report.filter((r) => r.deactivated != null)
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
