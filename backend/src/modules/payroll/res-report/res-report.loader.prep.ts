import {
  buildResSkuGroupIndex,
  fallbackResProductGroupIds,
  pickResPlanRows
} from "./res-report.fallback.pure";
import type { PayrollUserSnapshot } from "../payroll.inputs";
import type { ResRawBundle } from "./res-report.queries";

export function withResPlanFallback(raw: ResRawBundle): ResRawBundle {
  const priorByMonth = new Map<string, ResRawBundle["priorPlans"]>();
  for (const p of raw.priorPlans) {
    const key = `${p.year}-${p.month}`;
    const arr = priorByMonth.get(key) ?? [];
    arr.push(p);
    priorByMonth.set(key, arr);
  }
  return {
    ...raw,
    plans: pickResPlanRows(
      raw.plans,
      [...priorByMonth.entries()].map(([key, plans]) => {
        const [y, m] = key.split("-").map(Number);
        return { year: y!, month: m!, plans };
      })
    )
  };
}

export function buildResProductGroupMap(
  bundle: ResRawBundle,
  groupNameById: Map<number, string>,
  sortGids: (arr: number[]) => number[]
): { prodGroups: Map<number, number[]>; skuToGroupId: Map<string, number> } {
  const prodGroups = new Map<number, number[]>();
  for (const l of bundle.kpiGroupProducts) {
    if (!groupNameById.has(l.kpi_group_id)) continue;
    const arr = prodGroups.get(l.product_id) ?? [];
    arr.push(l.kpi_group_id);
    prodGroups.set(l.product_id, arr);
  }
  for (const arr of prodGroups.values()) sortGids(arr);
  const skuToGroupId = buildResSkuGroupIndex(bundle.kpiGroups);
  for (const p of bundle.products) {
    const merged = fallbackResProductGroupIds(prodGroups.get(p.id) ?? [], p.sku, skuToGroupId);
    if (merged.length) prodGroups.set(p.id, merged);
  }
  return { prodGroups, skuToGroupId };
}

export function buildResAgentGroupMaps(
  bundle: ResRawBundle,
  groupNameById: Map<number, string>
): { userGroups: Map<number, number[]>; slotGroups: Map<number, number[]> } {
  const userGroups = new Map<number, number[]>();
  const slotGroups = new Map<number, number[]>();
  for (const l of bundle.kpiGroupAgents) {
    if (!groupNameById.has(l.kpi_group_id)) continue;
    if (l.user_id) {
      const a = userGroups.get(l.user_id) ?? [];
      if (!a.includes(l.kpi_group_id)) a.push(l.kpi_group_id);
      userGroups.set(l.user_id, a);
    }
    if (l.work_slot_id) {
      const a = slotGroups.get(l.work_slot_id) ?? [];
      if (!a.includes(l.kpi_group_id)) a.push(l.kpi_group_id);
      slotGroups.set(l.work_slot_id, a);
    }
  }
  return { userGroups, slotGroups };
}

export function pickResSlotHolders(links: ResRawBundle["slotLinks"]): {
  holderBySlot: Map<number, number>;
  slotByUser: Map<number, number>;
  slotStartedAt: Map<number, Date>;
} {
  const holderBySlot = new Map<number, number>();
  const slotStartedAt = new Map<number, Date>();
  const sorted = [...links].sort(
    (a, b) =>
      Number(a.ended_at != null) - Number(b.ended_at != null) ||
      b.started_at.getTime() - a.started_at.getTime()
  );
  for (const l of sorted) {
    if (holderBySlot.has(l.slot_id)) continue;
    holderBySlot.set(l.slot_id, l.user_id);
    if (!slotStartedAt.has(l.user_id)) slotStartedAt.set(l.user_id, l.started_at);
  }
  const slotByUser = new Map<number, number>();
  for (const [sid, uid] of holderBySlot) if (!slotByUser.has(uid)) slotByUser.set(uid, sid);
  return { holderBySlot, slotByUser, slotStartedAt };
}

export function toResPayrollSnapshots(users: ResRawBundle["users"]): PayrollUserSnapshot[] {
  return users.map((u) => ({
    id: u.id,
    role: u.role,
    position: u.position,
    branch: u.branch,
    trade_direction_id: u.trade_direction_id,
    is_active: u.is_active,
    hired_at: u.hired_at,
    dismissed_at: u.dismissed_at
  }));
}
