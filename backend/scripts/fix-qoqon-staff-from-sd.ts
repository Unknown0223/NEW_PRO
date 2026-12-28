/**
 * Qoqon xodimlarni SalesDoc ekraniga moslash:
 * agent PMQQ002–006, SVR Shaxnoza (451252), ekspeditor Otajonov (4445).
 * npx tsx scripts/fix-qoqon-staff-from-sd.ts
 */
import bcrypt from "bcryptjs";
import { prisma } from "../src/config/database";

const TENANT = 1;
const BRANCH = "Qoqon";
const PASSWORD = process.env.SALESDOC_STAFF_PASSWORD?.trim() || "unknown";

type Target = {
  role: "agent" | "expeditor" | "supervisor";
  name: string;
  code: string;
  login: string;
  phone?: string;
  nameMatchers: string[];
};

const TARGETS: Target[] = [
  {
    role: "agent",
    name: "Shermatov Masudjon",
    code: "PMQQ002",
    login: "pmqq002",
    phone: "994507777398",
    nameMatchers: ["shermatov"]
  },
  {
    role: "agent",
    name: "Baratov Rashidjon",
    code: "PMQQ003",
    login: "343251",
    phone: "998880551544",
    nameMatchers: ["baratov"]
  },
  {
    role: "agent",
    name: "Yo'ldoshev Abdulaziz",
    code: "PMQQ004",
    login: "436221",
    phone: "998916849011",
    nameMatchers: ["yo'ldoshev", "yoldoshev", "abdulaziz"]
  },
  {
    role: "agent",
    name: "Vakant",
    code: "PMQQ005",
    login: "77777",
    phone: "998777777777",
    nameMatchers: ["vakant"]
  },
  {
    role: "agent",
    name: "Nasriddinov Samadxon",
    code: "PMQQ006",
    login: "352541",
    phone: "998912019050",
    nameMatchers: ["nasriddinov"]
  },
  {
    role: "expeditor",
    name: "Maxamatkulov Muminjon",
    code: "QQEX001",
    login: "243513",
    phone: "998917507236",
    nameMatchers: ["maxamatkulov", "muminjon"]
  },
  {
    role: "expeditor",
    name: "Pirmatov Jamoliddin",
    code: "QQEX002",
    login: "6234534",
    phone: "998908502902",
    nameMatchers: ["pirmatov"]
  },
  {
    role: "expeditor",
    name: "Otajonov O'rinboy",
    code: "QQEX003",
    login: "4445",
    phone: "998902934445",
    nameMatchers: ["otajonov"]
  },
  {
    role: "supervisor",
    name: "Shaxnoza Saliyeva",
    code: "PMQQ001",
    login: "451252",
    nameMatchers: ["saliyeva", "shaxnoza", "shahnoza"]
  }
];

function norm(s: string): string {
  return s.toLowerCase().replace(/ё/g, "е").replace(/\s+/g, " ").trim();
}

async function main() {
  const hash = bcrypt.hashSync(PASSWORD, 8);
  const wh = await prisma.warehouse.findFirst({
    where: { tenant_id: TENANT, code: "f5-WH" },
    select: { id: true }
  });
  if (!wh) throw new Error("f5-WH yo‘q");
  const desk = await prisma.cashDesk.findFirst({
    where: { tenant_id: TENANT, name: `${BRANCH} Kassa` },
    select: { id: true }
  });

  const qoqonUsers = await prisma.user.findMany({
    where: {
      tenant_id: TENANT,
      OR: [
        { branch: { contains: "Qoq", mode: "insensitive" } },
        { branch: { contains: "Kokand", mode: "insensitive" } },
        { code: { startsWith: "PMQQ" } },
        { code: { startsWith: "QQEX" } },
        { code: { startsWith: "SD-Qoq" } },
        { code: { startsWith: "f5-" } }
      ]
    },
    select: { id: true, login: true, name: true, role: true, code: true, branch: true, phone: true }
  });

  // Kod/login unique urishmasin: vaqtincha bo'shatamiz
  for (const u of qoqonUsers) {
    await prisma.user.update({
      where: { id: u.id },
      data: {
        code: `TMP-QQ-${u.id}`.slice(0, 64),
        login: `tmp_qq_${u.id}`.slice(0, 64)
      }
    });
    u.code = `TMP-QQ-${u.id}`.slice(0, 64);
    u.login = `tmp_qq_${u.id}`.slice(0, 64);
  }

  const keepIds = new Set<number>();
  const agentSlotIds: number[] = [];
  const report: Array<Record<string, unknown>> = [];

  for (const t of TARGETS) {
    const roleRow = await prisma.role.upsert({
      where: { tenant_id_key: { tenant_id: TENANT, key: t.role } },
      create: { tenant_id: TENANT, key: t.role, name: t.role, is_system: true },
      update: {}
    });

    const candidates = qoqonUsers.filter((u) => {
      const n = norm(u.name);
      return t.nameMatchers.some((m) => n.includes(m));
    });
    // Prefer exact code, then login, then first match
    let user =
      candidates.find((u) => u.code === t.code) ||
      candidates.find((u) => u.login === t.login) ||
      candidates[0] ||
      null;

    if (!user) {
      const loginTaken = await prisma.user.findFirst({
        where: { tenant_id: TENANT, login: t.login },
        select: { id: true }
      });
      const login = loginTaken ? `qq-${t.login}` : t.login;
      user = await prisma.user.create({
        data: {
          tenant_id: TENANT,
          name: t.name,
          login,
          password_hash: hash,
          role: t.role === "supervisor" ? "supervisor" : t.role,
          code: t.code,
          branch: BRANCH,
          phone: t.phone || null,
          is_active: true,
          app_access: true,
          can_authorize: true,
          warehouse_id: wh.id,
          must_change_password: false
        }
      });
      qoqonUsers.push(user);
      report.push({ action: "create", ...t, id: user.id, login });
    } else {
      // Free login if held by another user
      const clash = await prisma.user.findFirst({
        where: { tenant_id: TENANT, login: t.login, NOT: { id: user.id } },
        select: { id: true }
      });
      const login = clash ? user.login : t.login;
      user = await prisma.user.update({
        where: { id: user.id },
        data: {
          name: t.name,
          login,
          password_hash: hash,
          role: t.role === "supervisor" ? "supervisor" : t.role,
          code: t.code,
          branch: BRANCH,
          phone: t.phone || user.phone || null,
          is_active: true,
          app_access: true,
          can_authorize: true,
          warehouse_id: wh.id,
          must_change_password: false
        }
      });
      report.push({ action: "update", ...t, id: user.id, login });
    }

    keepIds.add(user.id);
    await prisma.userRole.upsert({
      where: { user_id_role_id: { user_id: user.id, role_id: roleRow.id } },
      create: { user_id: user.id, role_id: roleRow.id },
      update: {}
    });

    const slotCode = t.code.slice(0, 32);
    const slot = await prisma.workSlot.upsert({
      where: { tenant_id_slot_code: { tenant_id: TENANT, slot_code: slotCode } },
      create: {
        tenant_id: TENANT,
        slot_code: slotCode,
        label: t.name.slice(0, 120),
        branch_code: BRANCH,
        branch_codes: [BRANCH],
        slot_type: t.role,
        is_active: true,
        warehouse_id: wh.id,
        warehouse_ids: [wh.id],
        cash_desk_id: desk?.id ?? null,
        cash_desk_ids: desk ? [desk.id] : []
      },
      update: {
        label: t.name.slice(0, 120),
        is_active: true,
        branch_code: BRANCH,
        warehouse_id: wh.id,
        cash_desk_id: desk?.id ?? null,
        slot_type: t.role
      }
    });

    // Slotda eski bog'lanish bo'lsa yopamiz; user boshqa slotda bo'lsa ham yopamiz
    await prisma.slotUserLink.updateMany({
      where: {
        tenant_id: TENANT,
        ended_at: null,
        OR: [{ slot_id: slot.id }, { user_id: user.id }]
      },
      data: { ended_at: new Date() }
    });
    await prisma.slotUserLink.create({
      data: { tenant_id: TENANT, slot_id: slot.id, user_id: user.id }
    });

    if (t.role === "agent") agentSlotIds.push(slot.id);
  }

  const svr = await prisma.user.findFirst({
    where: { tenant_id: TENANT, login: "451252" },
    select: { id: true }
  });
  if (svr) {
    await prisma.user.updateMany({
      where: { tenant_id: TENANT, id: { in: [...keepIds] }, role: "agent" },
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
          label: "Shaxnoza Saliyeva"
        }
      });
    }
  }

  // Dublikat / chalkash Qoqon userlarni o‘chirish (zakaz agent_id saqlanadi — keepIds ga remap)
  const drop = qoqonUsers.filter((u) => !keepIds.has(u.id));
  let remapped = 0;
  for (const d of drop) {
    const keep =
      TARGETS.map((t) => {
        const n = norm(d.name);
        if (!t.nameMatchers.some((m) => n.includes(m))) return null;
        return qoqonUsers.find((u) => keepIds.has(u.id) && u.code === t.code);
      }).find(Boolean) || null;
    const keepId = keep?.id;
    if (keepId) {
      await prisma.order.updateMany({
        where: { tenant_id: TENANT, agent_id: d.id },
        data: { agent_id: keepId }
      });
      await prisma.order.updateMany({
        where: { tenant_id: TENANT, expeditor_user_id: d.id },
        data: { expeditor_user_id: keepId }
      });
      await prisma.payment.updateMany({
        where: { tenant_id: TENANT, ledger_agent_id: d.id },
        data: { ledger_agent_id: keepId }
      });
      await prisma.payment.updateMany({
        where: { tenant_id: TENANT, expeditor_user_id: d.id },
        data: { expeditor_user_id: keepId }
      });
      await prisma.client.updateMany({
        where: { tenant_id: TENANT, agent_id: d.id },
        data: { agent_id: keepId }
      });
      remapped += 1;
    }
    await prisma.slotUserLink.updateMany({
      where: { tenant_id: TENANT, user_id: d.id, ended_at: null },
      data: { ended_at: new Date() }
    });
    await prisma.user.update({
      where: { id: d.id },
      data: {
        is_active: false,
        app_access: false,
        login: `deleted_qq_${d.id}_${Date.now()}`.slice(0, 64),
        code: `DEL-${d.id}`.slice(0, 64)
      }
    });
  }

  console.log(
    JSON.stringify(
      {
        password: PASSWORD,
        keep: report,
        deactivated: drop.map((d) => ({ id: d.id, name: d.name, login: d.login })),
        remapped,
        agentSlots: agentSlotIds,
        supervisorLogin: "451252"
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
