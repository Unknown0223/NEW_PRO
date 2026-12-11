/**
 * Namangan hodimlarni detail Exceldagi kodlarga moslash:
 * - login / password_hash O‘ZGARTIRILMAYDI
 * - PMNAM/NAMEX/NAMSV slot: bitta faol link
 * - SD-Nam orphan slotlari yopiladi
 * - SD-* dublikat userlar nofaol (login saqlanadi)
 *
 * npx tsx scripts/align-namangan-staff-slots-no-password.ts [sales.xlsx] [--apply] [--allow-prod]
 */
import path from "path";
import { prisma } from "../src/config/database";
import {
  ANDIJON_NAMANGAN_STAFF_TARGETS,
  staffNameMatches
} from "./lib/andijon-namangan-staff-roster.data";
import {
  filterRosterCodesPresentInDetail,
  planNamanganOrphanSlotCodesToEnd
} from "./lib/andijon-live-cutoff.pure";
import {
  aggregateDetailOrders,
  parseDetailSalesWorkbook
} from "./lib/andijon-detail-sales-parse";
import { planBranchStaffMerges } from "./lib/salesdoc-branch-staff-dedupe.pure";

const TENANT = 1;
const POMPI = 1;

function assertDbTarget(allowProd: boolean) {
  const url = process.env.DATABASE_URL ?? "";
  const host = url.replace(/^.*@/, "").split("/")[0] ?? "";
  const local = host.startsWith("localhost:") || host.startsWith("127.0.0.1:");
  if (!local && !allowProd) throw new Error(`faqat lokal yoki --allow-prod: ${host}`);
  if (!local && allowProd && process.env.NAMANGAN_PROD_APPLY !== "1") {
    throw new Error("prod uchun NAMANGAN_PROD_APPLY=1 kerak");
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
      "Детальный отчёт по продажам (08-12-2026) (3).xlsx"
    );
  const target = assertDbTarget(allowProd);

  const parsed = parseDetailSalesWorkbook(salesFile, { dealer: "namangan" });
  const orders = aggregateDetailOrders(parsed.lines);
  const detailAgentCodes = new Set<string>();
  for (const o of orders.values()) {
    if (o.agentCode) detailAgentCodes.add(o.agentCode.trim().toUpperCase());
  }

  const namanganTargets = ANDIJON_NAMANGAN_STAFF_TARGETS.filter((t) => t.branch === "Namangan");
  const rosterCodes = namanganTargets.map((t) => t.code);
  const activeCodes = filterRosterCodesPresentInDetail(detailAgentCodes, rosterCodes);
  const keepTargets = namanganTargets.filter(
    (t) =>
      t.role !== "agent" ||
      activeCodes.includes(t.code.toUpperCase()) ||
      t.code === "PMNAM001" ||
      t.code === "PMNAM007"
  );

  // Excelda bor, rosterda yo‘q PMNAM* — mavjud user bo‘lsa slotga bog‘lash uchun qo‘shamiz
  const extraAgentCodes = [...detailAgentCodes].filter(
    (c) => /^PMNAM\d+/i.test(c) && !rosterCodes.map((x) => x.toUpperCase()).includes(c)
  );

  const wh = await prisma.warehouse.findFirst({
    where: { tenant_id: TENANT, code: "f2-WH" },
    select: { id: true }
  });
  if (!wh) throw new Error("Namangan ombori yo‘q");
  const desk = await prisma.cashDesk.findFirst({
    where: { tenant_id: TENANT, name: { contains: "Namangan", mode: "insensitive" } },
    select: { id: true }
  });

  const users = await prisma.user.findMany({
    where: {
      tenant_id: TENANT,
      OR: [
        { branch: { equals: "Namangan", mode: "insensitive" } },
        { code: { startsWith: "PMNAM" } },
        { code: { startsWith: "NAMEX" } },
        { code: { startsWith: "NAMSV" } },
        { code: { startsWith: "SD-Nam" } },
        { code: { startsWith: "SDU-" } }
      ]
    },
    select: {
      id: true,
      name: true,
      login: true,
      code: true,
      role: true,
      is_active: true,
      password_hash: true,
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
        { slot_code: { startsWith: "PMNAM" } },
        { slot_code: { startsWith: "NAMEX" } },
        { slot_code: { startsWith: "NAMSV" } },
        { slot_code: { startsWith: "SD-Nam" } },
        { branch_code: "Namangan" }
      ]
    },
    select: { id: true, slot_code: true, label: true, is_active: true }
  });
  const orphanSlotCodes = planNamanganOrphanSlotCodesToEnd(
    slots,
    [...keepTargets.map((t) => t.code), ...extraAgentCodes]
  );

  const alive = (u: (typeof users)[number]) => {
    const login = (u.login ?? "").toLowerCase();
    return !login.startsWith("deleted_") && !login.startsWith("tmp_");
  };

  const bindingPlan: Array<{
    code: string;
    login: string;
    name: string;
    role: string;
    userId: number | null;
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
    const user = byLogin ?? byCode ?? byName ?? null;
    bindingPlan.push({
      code: t.code,
      login: t.login,
      name: t.name,
      role: t.role,
      userId: user?.id ?? null,
      action: user
        ? `slot+activate keep_login=${user.login} pwd_unchanged=${Boolean(user.password_hash)}`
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
      action: user
        ? `extra_excel_agent keep_login=${user.login} pwd_unchanged`
        : "MISSING_EXTRA_skip"
    });
  }

  console.log(
    JSON.stringify(
      {
        target,
        apply,
        detailAgentCodes: [...detailAgentCodes].sort(),
        activeAgentCodes: activeCodes,
        extraAgentCodes,
        mergePairs: mergePlan.length,
        mergeSample: mergePlan.slice(0, 5),
        orphanSlotCodes,
        bindingPlan,
        passwordNote: "hech qanday password_hash/login yozilmaydi"
      },
      null,
      2
    )
  );

  if (!apply) {
    console.log(JSON.stringify({ dry: true, hint: "--apply bilan yoziladi" }));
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
        data: { ended_at: new Date(), note: "align-namangan-staff-slots" }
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
      data: { ended_at: new Date(), note: "align-namangan-staff-slots" }
    });
    await prisma.workSlot.updateMany({
      where: { id: { in: orphanIds } },
      data: { is_active: false }
    });
  }

  for (const planned of bindingPlan) {
    const userId = planned.userId;
    if (!userId) continue;
    const user = await prisma.user.findFirst({
      where: { id: userId },
      select: { id: true, login: true, password_hash: true }
    });
    if (!user) continue;
    if (user.login.toLowerCase().startsWith("deleted_")) continue;

    await prisma.user.update({
      where: { id: user.id },
      data: {
        code: planned.code,
        name: planned.name,
        role: planned.role,
        branch: "Namangan",
        is_active: true,
        app_access: true,
        warehouse_id: wh.id,
        trade_direction_id: POMPI
        // login va password_hash — ataylab yo‘q
      }
    });

    const slot = await prisma.workSlot.upsert({
      where: { tenant_id_slot_code: { tenant_id: TENANT, slot_code: planned.code.slice(0, 32) } },
      create: {
        tenant_id: TENANT,
        slot_code: planned.code.slice(0, 32),
        label: planned.name.slice(0, 120),
        branch_code: "Namangan",
        branch_codes: ["Namangan"],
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
      data: { ended_at: new Date(), note: "align-namangan-staff-slots" }
    });
    await prisma.slotUserLink.create({
      data: { tenant_id: TENANT, slot_id: slot.id, user_id: user.id }
    });
  }

  await prisma.user.updateMany({
    where: {
      tenant_id: TENANT,
      is_active: true,
      OR: [{ code: { startsWith: "SD-Nam" } }, { code: { startsWith: "SDU-" } }]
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
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
