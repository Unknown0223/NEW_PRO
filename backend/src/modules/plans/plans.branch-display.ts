import {
  branchLabelLookup,
  branchVisibleName
} from "../tenant-settings/branch-display.pure";
import { loadBranchLabelSources } from "../tenant-settings/tenant-settings.refs";

export async function loadPlansBranchLookup(tenantId: number): Promise<Map<string, string>> {
  const sources = await loadBranchLabelSources(tenantId).catch(() => []);
  return branchLabelLookup(sources);
}

/** Katalog nomi. Noma’lum kod yashiriladi. */
export function plansBranchLabel(
  raw: string | null | undefined,
  lookup: Map<string, string>
): string | null {
  return branchVisibleName(raw, lookup);
}
