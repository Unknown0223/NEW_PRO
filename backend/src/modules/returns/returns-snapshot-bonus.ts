import { prisma } from "../../config/database";
import { orderBonusReturnUsesSnapshot } from "./returns-snapshot-bonus.pure";

export async function orderUsesSnapshotBonusReturn(
  tenantId: number,
  orderId: number
): Promise<boolean> {
  const o = await prisma.order.findFirst({
    where: { id: orderId, tenant_id: tenantId },
    select: {
      applied_auto_bonus_rule_ids: true,
      applied_bonus_rules_snapshot: true,
      items: { where: { is_bonus: true }, select: { id: true }, take: 1 }
    }
  });
  if (!o) return false;
  return orderBonusReturnUsesSnapshot({
    appliedAutoBonusRuleIds: o.applied_auto_bonus_rule_ids,
    appliedBonusRulesSnapshot: o.applied_bonus_rules_snapshot,
    hasBonusLines: o.items.length > 0
  });
}

export async function ordersUseSnapshotBonusReturn(
  tenantId: number,
  orderIds: number[]
): Promise<boolean> {
  const ids = [...new Set(orderIds.filter((id) => Number.isFinite(id) && id > 0))];
  if (ids.length === 0) return false;
  for (const id of ids) {
    if (!(await orderUsesSnapshotBonusReturn(tenantId, id))) return false;
  }
  return true;
}
