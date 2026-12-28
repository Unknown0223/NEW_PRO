import { loadTenantBranchesForAccess } from "../tenant-settings/tenant-settings.profile.read";
import { unionBranchKeys } from "./kpi-group-branch-keys.pure";

export async function resolveKpiBranchKeys(tenantId: number, keys: readonly string[]): Promise<string[]> {
  const wanted = unionBranchKeys([], keys);
  if (wanted.length === 0) return [];
  const catalog = await loadTenantBranchesForAccess(tenantId);
  const active = catalog.filter((b) => b.active !== false && b.name.trim());
  if (active.length === 0) return wanted;
  const byName = new Map(active.map((b) => [b.name.trim().toLowerCase(), b.name.trim()]));
  const resolved: string[] = [];
  for (const key of wanted) {
    const name = byName.get(key.toLowerCase());
    if (!name) throw new Error("BAD_BRANCH_KEYS");
    resolved.push(name);
  }
  return unionBranchKeys([], resolved);
}
