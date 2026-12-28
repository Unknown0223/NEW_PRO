import { prisma } from "../../../config/database";

export type ProposalRowRef = {
  user_id: number;
  kpi_group_id: number;
  work_slot_id?: number | null;
};

export type ProposalTenantIds = {
  userIds: ReadonlySet<number>;
  kpiGroupIds: ReadonlySet<number>;
  workSlotIds: ReadonlySet<number>;
};

/** Qatorlardagi tenantga tegishli bo‘lmagan id lar. */
export function collectForeignProposalRowIds(
  rows: ReadonlyArray<ProposalRowRef>,
  known: ProposalTenantIds
): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    if (!known.userIds.has(row.user_id)) {
      const key = `user:${row.user_id}`;
      if (!seen.has(key)) {
        seen.add(key);
        out.push(key);
      }
    }
    if (!known.kpiGroupIds.has(row.kpi_group_id)) {
      const key = `kpi:${row.kpi_group_id}`;
      if (!seen.has(key)) {
        seen.add(key);
        out.push(key);
      }
    }
    if (row.work_slot_id != null && !known.workSlotIds.has(row.work_slot_id)) {
      const key = `slot:${row.work_slot_id}`;
      if (!seen.has(key)) {
        seen.add(key);
        out.push(key);
      }
    }
  }
  return out;
}

export async function assertProposalRowsInTenant(
  tenantId: number,
  rows: ReadonlyArray<ProposalRowRef> | undefined
): Promise<void> {
  if (!rows?.length) return;

  const userIds = [...new Set(rows.map((r) => r.user_id))];
  const kpiGroupIds = [...new Set(rows.map((r) => r.kpi_group_id))];
  const workSlotIds = [
    ...new Set(rows.map((r) => r.work_slot_id).filter((id): id is number => id != null && id > 0))
  ];

  const [users, groups, slots] = await Promise.all([
    prisma.user.findMany({
      where: { tenant_id: tenantId, id: { in: userIds } },
      select: { id: true }
    }),
    prisma.kpiGroup.findMany({
      where: { tenant_id: tenantId, id: { in: kpiGroupIds } },
      select: { id: true }
    }),
    workSlotIds.length
      ? prisma.workSlot.findMany({
          where: { tenant_id: tenantId, id: { in: workSlotIds } },
          select: { id: true }
        })
      : Promise.resolve([] as Array<{ id: number }>)
  ]);

  const foreign = collectForeignProposalRowIds(rows, {
    userIds: new Set(users.map((u) => u.id)),
    kpiGroupIds: new Set(groups.map((g) => g.id)),
    workSlotIds: new Set(slots.map((s) => s.id))
  });
  if (foreign.length) throw new Error("BAD_ROW_REF");
}
