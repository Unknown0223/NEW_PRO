/** Qoqon staff→slot (POMPI). login/password_hash yozilmaydi (deleted_ restore istisno).
 * npx tsx scripts/align-qoqon-staff-slots-no-password.ts [sales.xlsx] [--apply] [--allow-prod]
 */
import path from "path";
import { prisma } from "../src/config/database";
import {
  filterRosterCodesPresentInDetail,
  planQoqonOrphanSlotCodesToEnd
} from "./lib/andijon-live-cutoff.pure";
import {
  aggregateDetailOrders,
  parseDetailSalesWorkbook
} from "./lib/andijon-detail-sales-parse";
import { planBranchStaffMerges } from "./lib/salesdoc-branch-staff-dedupe.pure";
import { QOQON_STAFF_TARGETS, staffNameMatches } from "./lib/qoqon-staff-roster.data";

const TENANT = 1;
const POMPI = 1;
const BRANCH = "Qoqon";

function assertDbTarget(allowProd: boolean) {
  const url = process.env.DATABASE_URL ?? "";
  const host = url.replace(/^.*@/, "").split("/")[0] ?? "";
  const local = host.startsWith("localhost:") || host.startsWith("127.0.0.1:");
  if (!local && !allowProd) throw new Error(`faqat lokal yoki --allow-prod: ${host}`);
  if (!local && allowProd && process.env.QOQON_PROD_APPLY !== "1") {
    throw new Error("prod uchun QOQON_PROD_APPLY=1 kerak");
  }
  return { host, local };
}

async function main() {
  const args = process.argv.slice(2).filter((a) => a !== "--");
  const apply = args.includes("--apply");
  const allowProd = args.includes("--allow-prod");
  const salesFile =
    args.find((a) => !a.startsWith("--")) ||
    path.join(
      process.env.USERPROFILE || "",
      "Downloads",
      "Детальный отчёт по продажам (09-12-2026).xlsx"
    );
  const target = assertDbTarget(allowProd);

  const parsed = parseDetailSalesWorkbook(salesFile, { dealer: "qoqon" });
  const orders = aggregateDetailOrders(parsed.lines);
  const detailAgentCodes = new Set<string>();
  for (const o of orders.values()) {
    if (o.agentCode) detailAgentCodes.add(o.agentCode.trim().toUpperCase());
  }

  const rosterCodes = QOQON_STAFF_TARGETS.map((t) => t.code);
  const activeCodes = filterRosterCodesPresentInDetail(detailAgentCodes, rosterCodes);
  const keepTargets = QOQON_STAFF_TARGETS.filter(
    (t) =>
      t.role !== "agent" ||
      activeCodes.includes(t.code.toUpperCase()) ||
      t.code === "PMQQ001" ||
      t.code === "PMQQ005"
  );

  const extraAgentCodes = [...detailAgentCodes].filter(
    (c) => /^PMQQ\d+/i.test(c) && !rosterCodes.map((x) => x.toUpperCase()).includes(c)
  );

  const wh = await prisma.warehouse.findFirst({
    where: { tenant_id: TENANT, code: "f5-WH" },
    select: { id: true }
  });
  if (!wh) throw new Error("Qoqon ombori yo‘q");
  const desk = await prisma.cashDesk.findFirst({
    where: {
      tenant_id: TENANT,
      OR: [
        { name: { contains: "Qoqon", mode: "insensitive" } },
        { name: { contains: "Kokand", mode: "insensitive" } }
      ]
    },
    select: { id: true }
  });

  const users = await prisma.user.findMany({
    where: {
      tenant_id: TENANT,
      OR: [
        { branch: { contains: "Qoq", mode: "insensitive" } },
        { branch: { contains: "Kokand", mode: "insensitive" } },
        { branch: { contains: "Коканд", mode: "insensitive" } },
        { code: { startsWith: "PMQQ" } },
        { code: { startsWith: "QQEX" } },
        { code: { startsWith: "SD-Qoq" } },
        { code: { startsWith: "SDU-" } },
        { code: { startsWith: "f5-" } }
      ]
    },
    select: {
      id: true,
      name: true,
      login: true,
      code: true,
      role: true,
      is_active: true,
      _count: { select: { orders_as_agent: true, clients_as_agent: true } }
    }
  });

  const mergePlan = planBranchStaffMerges(
    users.map((u) => ({
      id: u.id,
      name: u.name,
      code: u.code,
      isActive: u.is_active,
      orders: u._count.orders_as_agent,
      clients: u._count.clients_as_agent
    }))
  );

  const slots = await prisma.workSlot.findMany({
    where: {
      tenant_id: TENANT,
      deleted_at: null,
      OR: [
        { slot_code: { startsWith: "PMQQ" } },
        { slot_code: { startsWith: "QQEX" } },
        { slot_code: { startsWith: "SD-Qoq" } },
        { slot_code: { startsWith: "f5-" } },
        { branch_code: BRANCH }
      ]
    },
    select: { id: true, slot_code: true, label: true, is_active: true }
  });
  const orphanSlotCodes = planQoqonOrphanSlotCodesToEnd(
    slots,
    [...keepTargets.map((t) => t.code), ...extraAgentCodes]
  );

  const alive = (u: (typeof users)[number]) => {
    const login = (u.login ?? "").toLowerCase();
    return !login.startsWith("deleted_") && !login.startsWith("tmp_");
  };
  const softDeleted = (u: (typeof users)[number]) => {
    const login = (u.login ?? "").toLowerCase();
    return login.startsWith("deleted_") || login.startsWith("tmp_") || !u.is_active;
  };

  const bindingPlan: Array<{
    code: string;
    login: string;
    name: string;
    role: string;
    userId: number | null;
    restoreLogin: string | null;
    action: string;
  }> = [];

  for (const t of keepTargets) {
    const byLogin = users.find(
      (u) => alive(u) && (u.login ?? "").toLowerCase() === t.login.toLowerCase()
    );
    const byCode = users.find(
      (u) => alive(u) && (u.code ?? "").toUpperCase() === t.code.toUpperCase()
    );
    const byName = users.find(
      (u) => alive(u) && u.role === t.role && staffNameMatches(u.name, t.nameMatchers)
    );
    const byDeletedName = users.find(
      (u) => softDeleted(u) && staffNameMatches(u.name, t.nameMatchers)
    );
    const user = byLogin ?? byCode ?? byName ?? byDeletedName ?? null;
    const needsLoginRestore = Boolean(user && softDeleted(user));
    bindingPlan.push({
      code: t.code,
      login: t.login,
      name: t.name,
      role: t.role,
      userId: user?.id ?? null,
      restoreLogin: needsLoginRestore ? t.login : null,
      action: user
        ? needsLoginRestore
          ? `reactivate_deleted keep_pwd restore_login=${t.login}`
          : `slot+activate keep_login=${user.login}`
        : "MISSING_USER_skip_create"
    });
  }

  for (const code of extraAgentCodes) {
    const user = users.find((u) => alive(u) && (u.code ?? "").toUpperCase() === code);
    bindingPlan.push({
      code,
      login: user?.login ?? "",
      name: user?.name ?? code,
      role: "agent",
      userId: user?.id ?? null,
      restoreLogin: null,
      action: user
        ? `extra_excel_agent keep_login=${user.login} pwd_unchanged`
        : "MISSING_EXTRA_skip"
    });
  }

  console.log(
    JSON.stringify({
      target,
      apply,
      activeAgentCodes: activeCodes,
      extraAgentCodes,
      mergePairs: mergePlan.length,
      orphanSlotCodes,
      bindingPlan,
      note: "password_hash yozilmaydi; login faqat deleted_/tmp_ restore"
    })
  );
  if (!apply) {
    console.log(JSON.stringify({ dry: true, hint: "--apply" }));
    return;
  }

  for (const m of mergePlan) {
    for (const dropId of m.dropIds) {
      await prisma.order.updateMany({
        where: { tenant_id: TENANT, agent_id: dropId },
        data: { agent_id: m.keepId }
      });
      await prisma.order.updateMany({
        where: { tenant_id: TENANT, expeditor_user_id: dropId },
        data: { expeditor_user_id: m.keepId }
      });
      await prisma.payment.updateMany({
        where: { tenant_id: TENANT, ledger_agent_id: dropId },
        data: { ledger_agent_id: m.keepId }
      });
      await prisma.client.updateMany({
        where: { tenant_id: TENANT, agent_id: dropId },
        data: { agent_id: m.keepId }
      });
      await prisma.slotUserLink.updateMany({
        where: { tenant_id: TENANT, user_id: dropId, ended_at: null },
        data: { ended_at: new Date(), note: "align-qoqon-staff-slots" }
      });
      await prisma.user.update({
        where: { id: dropId },
        data: { is_active: false, app_access: false }
      });
    }
  }

  const orphanIds = slots.filter((s) => orphanSlotCodes.includes(s.slot_code)).map((s) => s.id);
  if (orphanIds.length) {
    await prisma.slotUserLink.updateMany({
      where: { tenant_id: TENANT, slot_id: { in: orphanIds }, ended_at: null },
      data: { ended_at: new Date(), note: "align-qoqon-staff-slots" }
    });
    await prisma.workSlot.updateMany({
      where: { id: { in: orphanIds } },
      data: { is_active: false }
    });
  }

  const agentSlotIds: number[] = [];
  for (const planned of bindingPlan) {
    const userId = planned.userId;
    if (!userId) continue;
    const user = await prisma.user.findFirst({
      where: { tenant_id: TENANT, id: userId },
      select: { id: true, login: true }
    });
    if (!user) continue;

    let loginPatch: string | undefined;
    if (
      planned.restoreLogin &&
      /^(deleted_|tmp_)/i.test(user.login) 
    ) {
      const clash = await prisma.user.findFirst({
        where: { tenant_id: TENANT, login: planned.restoreLogin, NOT: { id: user.id } },
        select: { id: true }
      });
      if (!clash) loginPatch = planned.restoreLogin;
    }

    await prisma.user.update({
      where: { id: user.id },
      data: {
        code: planned.code,
        name: planned.name,
        role: planned.role,
        branch: BRANCH,
        is_active: true,
        app_access: true,
        warehouse_id: wh.id,
        trade_direction_id: POMPI,
        ...(loginPatch ? { login: loginPatch } : {})
      }
    });

    const slot = await prisma.workSlot.upsert({
      where: { tenant_id_slot_code: { tenant_id: TENANT, slot_code: planned.code.slice(0, 32) } },
      create: {
        tenant_id: TENANT,
        slot_code: planned.code.slice(0, 32),
        label: planned.name.slice(0, 120),
        branch_code: BRANCH,
        branch_codes: [BRANCH],
        slot_type: planned.role,
        is_active: true,
        warehouse_id: wh.id,
        warehouse_ids: [wh.id],
        cash_desk_id: desk?.id ?? null,
        cash_desk_ids: desk ? [desk.id] : [],
        direction_id: POMPI
      },
      update: {
        label: planned.name.slice(0, 120),
        is_active: true,
        warehouse_id: wh.id,
        warehouse_ids: [wh.id],
        cash_desk_id: desk?.id ?? null,
        direction_id: POMPI,
        deleted_at: null
      }
    });

    await prisma.slotUserLink.updateMany({
      where: {
        tenant_id: TENANT,
        ended_at: null,
        OR: [{ slot_id: slot.id }, { user_id: user.id }]
      },
      data: { ended_at: new Date(), note: "align-qoqon-staff-slots" }
    });
    await prisma.slotUserLink.create({
      data: { tenant_id: TENANT, slot_id: slot.id, user_id: user.id }
    });
    if (planned.role === "agent") agentSlotIds.push(slot.id);
  }

  const svr = await prisma.user.findFirst({
    where: { tenant_id: TENANT, code: "PMQQ001", is_active: true },
    select: { id: true }
  });
  if (svr) {
    await prisma.user.updateMany({
      where: {
        tenant_id: TENANT,
        id: { in: bindingPlan.map((b) => b.userId).filter((x): x is number => x != null) },
        role: "agent"
      },
      data: { supervisor_user_id: svr.id }
    });
    const svrSlot = await prisma.workSlot.findFirst({
      where: { tenant_id: TENANT, slot_code: "PMQQ001" },
      select: { id: true }
    });
    if (svrSlot) {
      await prisma.workSlot.update({
        where: { id: svrSlot.id },
        data: {
          supervisee_agent_slot_ids: agentSlotIds,
          is_active: true,
          direction_id: POMPI
        }
      });
    }
  }

  await prisma.user.updateMany({
    where: {
      tenant_id: TENANT,
      is_active: true,
      OR: [
        { code: { startsWith: "SD-Qoq" } },
        { code: { startsWith: "SDU-" } },
        { code: { startsWith: "f5-" } }
      ]
    },
    data: { is_active: false, app_access: false }
  });

  console.log(
    JSON.stringify({
      applied: true,
      merges: mergePlan.length,
      orphansEnded: orphanIds.length,
      bound: bindingPlan.filter((b) => b.userId).length
    })
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
