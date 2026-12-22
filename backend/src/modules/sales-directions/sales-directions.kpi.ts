import type { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import { appendTenantAuditEvent } from "../../lib/tenant-audit";
import type { KpiGroupDetailRow, KpiGroupListRow } from "./sales-directions.kpi.types";
import { normCode } from "./sales-directions.shared";
import { loadActiveWorkSlotsByUserIds } from "../work-slots/work-slots.query.read";
import { assertUniqueKpiProducts } from "./sales-directions.kpi-conflict";
import { resolveKpiBranchKeys } from "./kpi-group-branches";

function userFio(u: { name: string }): string {
  return u.name.trim();
}

async function kpiGroupAgentRows(kpiGroupId: number, agentUserIds: number[]) {
  const slots = await loadActiveWorkSlotsByUserIds(agentUserIds);
  return agentUserIds.map((user_id) => ({
    kpi_group_id: kpiGroupId,
    user_id,
    work_slot_id: slots.get(user_id)?.slot_id ?? null
  }));
}

export async function listKpiGroups(
  tenantId: number,
  q: { is_active?: boolean; search?: string }
): Promise<KpiGroupListRow[]> {
  const where: Prisma.KpiGroupWhereInput = { tenant_id: tenantId };
  if (q.is_active !== undefined) where.is_active = q.is_active;
  const s = q.search?.trim();
  if (s) {
    where.OR = [
      { name: { contains: s, mode: "insensitive" } },
      { code: { contains: s, mode: "insensitive" } },
      { comment: { contains: s, mode: "insensitive" } }
    ];
  }
  const rows = await prisma.kpiGroup.findMany({
    where,
    orderBy: [{ sort_order: "asc" }, { name: "asc" }, { id: "asc" }],
    include: {
      products: {
        take: 3,
        include: {
          product: { select: { id: true, name: true, sku: true } }
        }
      },
      agents: {
        include: {
          user: { select: { id: true, name: true, code: true, role: true } }
        }
      },
      _count: { select: { products: true, agents: true } }
    }
  });
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    code: r.code,
    sort_order: r.sort_order,
    comment: r.comment,
    is_active: r.is_active,
    products: r.products.map((x) => ({
      id: x.product.id,
      name: x.product.name,
      sku: x.product.sku
    })),
    agents: r.agents.map((x) => ({
      id: x.user.id,
      fio: userFio(x.user),
      code: x.user.code,
      role: x.user.role
    })),
    branch_keys: r.branch_keys,
    product_total: r._count.products,
    agent_total: r._count.agents
  }));
}

export async function getKpiGroupDetail(tenantId: number, id: number): Promise<KpiGroupDetailRow | null> {
  const row = await prisma.kpiGroup.findFirst({
    where: { id, tenant_id: tenantId },
    include: {
      products: { select: { product_id: true } },
      agents: { select: { user_id: true } }
    }
  });
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    code: row.code,
    sort_order: row.sort_order,
    comment: row.comment,
    is_active: row.is_active,
    product_ids: row.products.map((p) => p.product_id),
    agent_user_ids: row.agents.map((a) => a.user_id),
    branch_keys: row.branch_keys
  };
}

async function assertKpiProductIds(tenantId: number, ids: number[]): Promise<void> {
  if (ids.length === 0) return;
  const uniq = [...new Set(ids)];
  const n = await prisma.product.count({
    where: { tenant_id: tenantId, id: { in: uniq } }
  });
  if (n !== uniq.length) throw new Error("BAD_PRODUCT_IDS");
}

async function assertKpiAgentUserIds(tenantId: number, ids: number[]): Promise<void> {
  if (ids.length === 0) return;
  const uniq = [...new Set(ids)];
  const n = await prisma.user.count({
    where: { tenant_id: tenantId, id: { in: uniq }, NOT: { role: "admin" } }
  });
  if (n !== uniq.length) throw new Error("BAD_AGENT_IDS");
}

const ROLE_LABEL: Record<string, string> = {
  agent: "Агент",
  supervisor: "Супервайзер",
  manager: "Менеджер",
  regional_manager: "Региональный менеджер",
  sales_director: "Директор по продажам",
  director: "Директор",
  expeditor: "Экспедитор",
  operator: "Оператор"
};

/** KPI guruhiga biriktirish: admin dan boshqa barcha faol xodimlar. */
export async function listKpiMemberOptions(tenantId: number) {
  const rows = await prisma.user.findMany({
    where: { tenant_id: tenantId, is_active: true, NOT: { role: "admin" } },
    select: { id: true, name: true, code: true, role: true },
    orderBy: [{ role: "asc" }, { name: "asc" }],
    take: 5000
  });
  return rows.map((r) => ({
    id: r.id,
    fio: r.name.trim(),
    code: r.code,
    role: r.role,
    role_label: ROLE_LABEL[r.role] ?? r.role
  }));
}

export async function createKpiGroup(
  tenantId: number,
  input: {
    name: string;
    code?: string | null;
    sort_order?: number;
    comment?: string | null;
    is_active?: boolean;
    product_ids?: number[];
    agent_user_ids?: number[];
    branch_keys?: string[];
  },
  actorUserId: number | null
): Promise<KpiGroupDetailRow> {
  const code = normCode(input.code ?? null);
  if (code) {
    const dup = await prisma.kpiGroup.findFirst({
      where: { tenant_id: tenantId, code }
    });
    if (dup) throw new Error("DUPLICATE_CODE");
  }
  const product_ids = input.product_ids ?? [];
  const agent_user_ids = input.agent_user_ids ?? [];
  const branch_keys = await resolveKpiBranchKeys(tenantId, input.branch_keys ?? []);
  await assertKpiProductIds(tenantId, product_ids);
  await assertKpiAgentUserIds(tenantId, agent_user_ids);
  if (input.is_active !== false) await assertUniqueKpiProducts(tenantId, null, product_ids, agent_user_ids);

  const row = await prisma.$transaction(async (tx) => {
    const g = await tx.kpiGroup.create({
      data: {
        tenant_id: tenantId,
        name: input.name.trim(),
        code,
        sort_order: input.sort_order ?? 0,
        comment: input.comment?.trim() || null,
        is_active: input.is_active ?? true,
        branch_keys
      }
    });
    if (product_ids.length) {
      await tx.kpiGroupProduct.createMany({
        data: product_ids.map((product_id) => ({ kpi_group_id: g.id, product_id }))
      });
    }
    if (agent_user_ids.length) {
      await tx.kpiGroupAgent.createMany({
        data: await kpiGroupAgentRows(g.id, agent_user_ids)
      });
    }
    return g;
  });

  await appendTenantAuditEvent({
    tenantId,
    actorUserId,
    entityType: "kpi_group",
    entityId: row.id,
    action: "create",
    payload: { name: row.name, product_ids, agent_user_ids }
  });

  const detail = await getKpiGroupDetail(tenantId, row.id);
  if (!detail) throw new Error("NOT_FOUND");
  return detail;
}

export async function patchKpiGroup(
  tenantId: number,
  id: number,
  input: Partial<{
    name: string;
    code: string | null;
    sort_order: number;
    comment: string | null;
    is_active: boolean;
    product_ids: number[];
    agent_user_ids: number[];
    branch_keys: string[];
  }>,
  actorUserId: number | null
): Promise<KpiGroupDetailRow> {
  const existing = await prisma.kpiGroup.findFirst({ where: { id, tenant_id: tenantId } });
  if (!existing) throw new Error("NOT_FOUND");

  const code =
    input.code !== undefined ? normCode(input.code) : (existing.code as string | null);
  if (code && input.code !== undefined) {
    const dup = await prisma.kpiGroup.findFirst({
      where: { tenant_id: tenantId, code, NOT: { id } }
    });
    if (dup) throw new Error("DUPLICATE_CODE");
  }

  if (input.product_ids !== undefined) {
    await assertKpiProductIds(tenantId, input.product_ids);
  }
  if (input.agent_user_ids !== undefined) {
    await assertKpiAgentUserIds(tenantId, input.agent_user_ids);
  }
  const branch_keys =
    input.branch_keys !== undefined ? await resolveKpiBranchKeys(tenantId, input.branch_keys) : undefined;
  const active = input.is_active ?? existing.is_active;
  if (active && (input.product_ids !== undefined || input.agent_user_ids !== undefined || input.is_active === true)) {
    const [curProducts, curUsers] = await Promise.all([
      input.product_ids !== undefined
        ? Promise.resolve(input.product_ids)
        : prisma.kpiGroupProduct.findMany({ where: { kpi_group_id: id }, select: { product_id: true } }).then((r) => r.map((x) => x.product_id)),
      input.agent_user_ids !== undefined
        ? Promise.resolve(input.agent_user_ids)
        : prisma.kpiGroupAgent.findMany({ where: { kpi_group_id: id }, select: { user_id: true } }).then((r) => r.map((x) => x.user_id))
    ]);
    await assertUniqueKpiProducts(tenantId, id, curProducts, curUsers);
  }

  await prisma.$transaction(async (tx) => {
    await tx.kpiGroup.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name.trim() } : {}),
        ...(input.sort_order !== undefined ? { sort_order: input.sort_order } : {}),
        ...(input.code !== undefined ? { code } : {}),
        ...(input.comment !== undefined ? { comment: input.comment?.trim() || null } : {}),
        ...(input.is_active !== undefined ? { is_active: input.is_active } : {}),
        ...(branch_keys !== undefined ? { branch_keys } : {})
      }
    });
    if (input.product_ids !== undefined) {
      await tx.kpiGroupProduct.deleteMany({ where: { kpi_group_id: id } });
      if (input.product_ids.length) {
        await tx.kpiGroupProduct.createMany({
          data: input.product_ids.map((product_id) => ({ kpi_group_id: id, product_id }))
        });
      }
    }
    if (input.agent_user_ids !== undefined) {
      await tx.kpiGroupAgent.deleteMany({ where: { kpi_group_id: id } });
      if (input.agent_user_ids.length) {
        await tx.kpiGroupAgent.createMany({
          data: await kpiGroupAgentRows(id, input.agent_user_ids)
        });
      }
    }
  });

  await appendTenantAuditEvent({
    tenantId,
    actorUserId,
    entityType: "kpi_group",
    entityId: id,
    action: "patch",
    payload: input
  });

  const detail = await getKpiGroupDetail(tenantId, id);
  if (!detail) throw new Error("NOT_FOUND");
  return detail;
}

/** Tanlangan mahsulotlarni bitta KPI guruhiga biriktirish (oldingi KPI bog‘lanishlari olib tashlanadi). */
export async function bulkSetProductsKpiGroup(
  tenantId: number,
  productIds: number[],
  kpiGroupId: number | null,
  actorUserId: number | null
): Promise<{ updated: number }> {
  const uniq = [...new Set(productIds)];
  if (uniq.length === 0) return { updated: 0 };
  await assertKpiProductIds(tenantId, uniq);

  if (kpiGroupId != null) {
    const group = await prisma.kpiGroup.findFirst({
      where: { id: kpiGroupId, tenant_id: tenantId }
    });
    if (!group) throw new Error("NOT_FOUND");
  }

  await prisma.$transaction(async (tx) => {
    await tx.kpiGroupProduct.deleteMany({
      where: {
        product_id: { in: uniq },
        product: { tenant_id: tenantId }
      }
    });
    if (kpiGroupId != null) {
      await tx.kpiGroupProduct.createMany({
        data: uniq.map((product_id) => ({ kpi_group_id: kpiGroupId, product_id })),
        skipDuplicates: true
      });
    }
  });

  await appendTenantAuditEvent({
    tenantId,
    actorUserId,
    entityType: "kpi_group",
    entityId: kpiGroupId ?? 0,
    action: "bulk_assign_products",
    payload: { product_ids: uniq, kpi_group_id: kpiGroupId }
  });

  return { updated: uniq.length };
}
