import { prisma } from "../../config/database";
import { parseChain } from "./staff-transfer.chain";

type ListFilter = { status?: string; user_id?: number };

async function namesFor(tenantId: number, ids: number[]) {
  const rows = await prisma.user.findMany({
    where: { tenant_id: tenantId, id: { in: [...new Set(ids)] } },
    select: { id: true, name: true, role: true }
  });
  return new Map(rows.map((r) => [r.id, r]));
}

export async function listStaffTransfers(tenantId: number, filter: ListFilter) {
  const rows = await prisma.staffTransferRequest.findMany({
    where: {
      tenant_id: tenantId,
      ...(filter.status ? { status: filter.status } : {}),
      ...(filter.user_id ? { user_id: filter.user_id } : {})
    },
    orderBy: { id: "desc" },
    take: 200,
    include: { approvals: { orderBy: { id: "asc" } } }
  });
  const names = await namesFor(
    tenantId,
    rows.flatMap((r) => [r.user_id, r.created_by, ...parseChain(r.chain).map((c) => c.user_id)].filter((id): id is number => id != null))
  );
  return rows.map((r) => ({
    ...r,
    hire_password_hash: undefined,
    web_password_hash: undefined,
    effective_date: r.effective_date.toISOString().slice(0, 10),
    user_name: (r.user_id != null ? names.get(r.user_id)?.name : r.hire_name) ?? "",
    created_by_name: names.get(r.created_by)?.name ?? "",
    chain: parseChain(r.chain).map((c) => ({ ...c, name: names.get(c.user_id)?.name ?? "" }))
  }));
}

export async function getStaffTransfer(tenantId: number, id: number) {
  const all = await listStaffTransfers(tenantId, {});
  const row = all.find((r) => r.id === id);
  if (!row) throw new Error("NOT_FOUND");
  return row;
}

/** Forma tanlovlari — faqat nomlar (kod/login yo'q). */
export async function staffTransferOptions(tenantId: number) {
  const [users, hireUsers, managers, slots, cashDesks] = await Promise.all([
    prisma.user.findMany({
      where: { tenant_id: tenantId, is_active: true, role: { not: "admin" } },
      select: { id: true, name: true, role: true, manager_user_id: true, supervisor_user_id: true },
      orderBy: { name: "asc" },
      take: 2000
    }),
    prisma.user.findMany({
      where: { tenant_id: tenantId, role: { not: "admin" } },
      select: { id: true, name: true, role: true, manager_user_id: true, supervisor_user_id: true },
      orderBy: { name: "asc" },
      take: 2000
    }),
    prisma.user.findMany({
      where: { tenant_id: tenantId, is_active: true },
      select: { id: true, name: true, role: true, manager_user_id: true, supervisor_user_id: true },
      orderBy: { name: "asc" },
      take: 2000
    }),
    prisma.workSlot.findMany({
      where: { tenant_id: tenantId, is_active: true, deleted_at: null },
      select: {
        id: true,
        label: true,
        slot_code: true,
        slot_type: true,
        user_links: { where: { ended_at: null }, select: { user_id: true } }
      },
      orderBy: { slot_code: "asc" },
      take: 2000
    }),
    prisma.cashDesk.findMany({
      where: { tenant_id: tenantId, is_active: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" }
    })
  ]);
  return {
    users,
    hire_users: hireUsers,
    managers,
    slots: slots.map((s) => ({
      id: s.id,
      slot_type: s.slot_type,
      // Yorliq — faqat nom; nom bo'lmasa kod (fallback).
      name: s.label?.trim() || s.slot_code,
      occupied: s.user_links.length > 0,
      occupant_user_id: s.user_links[0]?.user_id ?? null
    })),
    cash_desks: cashDesks
  };
}

/** Xodim rol tarixi (karta lentasi). */
export async function staffRoleHistory(tenantId: number, userId: number) {
  const rows = await prisma.staffRoleHistory.findMany({
    where: { tenant_id: tenantId, user_id: userId },
    orderBy: [{ effective_date: "desc" }, { id: "desc" }],
    take: 100
  });
  return rows.map((r) => ({ ...r, effective_date: r.effective_date.toISOString().slice(0, 10) }));
}

/** Kadrlar harakati hisoboti: davr ichida kuchga kirgan o'tkazishlar. */
export async function staffTransferReport(tenantId: number, from: string, to: string) {
  const rows = await prisma.staffRoleHistory.findMany({
    where: {
      tenant_id: tenantId,
      effective_date: { gte: new Date(`${from}T00:00:00Z`), lte: new Date(`${to}T00:00:00Z`) }
    },
    orderBy: { effective_date: "desc" },
    take: 1000
  });
  const names = await namesFor(tenantId, rows.map((r) => r.user_id));
  return rows.map((r) => ({
    ...r,
    effective_date: r.effective_date.toISOString().slice(0, 10),
    user_name: names.get(r.user_id)?.name ?? ""
  }));
}
