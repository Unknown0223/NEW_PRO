import { unionBranchKeys } from "./kpi-group-branch-keys.pure";
import { unionPositiveIds } from "./kpi-group-bulk.pure";
import { getKpiGroupDetail, patchKpiGroup } from "./sales-directions.kpi";

export async function bulkPatchKpiGroups(
  tenantId: number,
  input: {
    ids: number[];
    is_active?: boolean;
    add_agent_user_ids?: number[];
    add_product_ids?: number[];
    add_branch_keys?: string[];
  },
  actorUserId: number | null
): Promise<{ updated: number }> {
  const ids = [...new Set(input.ids.filter((id) => Number.isInteger(id) && id > 0))];
  let updated = 0;
  for (const id of ids) {
    const detail = await getKpiGroupDetail(tenantId, id);
    if (!detail) continue;
    const body: {
      is_active?: boolean;
      agent_user_ids?: number[];
      product_ids?: number[];
      branch_keys?: string[];
    } = {};
    if (input.is_active !== undefined) body.is_active = input.is_active;
    if (input.add_agent_user_ids?.length) {
      body.agent_user_ids = unionPositiveIds(detail.agent_user_ids, input.add_agent_user_ids);
    }
    if (input.add_product_ids?.length) {
      body.product_ids = unionPositiveIds(detail.product_ids, input.add_product_ids);
    }
    if (input.add_branch_keys?.length) {
      body.branch_keys = unionBranchKeys(detail.branch_keys, input.add_branch_keys);
    }
    if (Object.keys(body).length === 0) continue;
    await patchKpiGroup(tenantId, id, body, actorUserId);
    updated += 1;
  }
  return { updated };
}
