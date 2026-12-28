import { prisma } from "../../config/database";
import { loadAccessDataScope } from "../access/access-agent-scope";
import { actorHasUnrestrictedDataScope } from "../access/access-staff-scope";
import {
  normalizeBranchKey,
  oblastBranchKeysFromTerritoryNames
} from "../access/access-scope-from-slot";
import type { DealersDailyRow, DealersDailySnapshot, DealersDailyTotals } from "./dashboard.dealers-daily.types";
import { successVisitPct } from "./dashboard.dealers-daily.recommended";

/** `null` — cheklovsiz (admin). Bo‘sh to‘plam — hech qaysi filial ko‘rinmaydi. */
export async function allowedDiaryBranchKeys(
  tenantId: number,
  actor: { userId: number | null; role: string }
): Promise<Set<string> | null> {
  if (!actor.userId || actorHasUnrestrictedDataScope(actor.role)) return null;
  const scope = await loadAccessDataScope(tenantId, actor.userId);
  const keys = new Set<string>();
  for (const code of scope.branch_codes) {
    const key = normalizeBranchKey(code);
    if (key) keys.add(key);
  }
  if (keys.size === 0) {
    for (const key of oblastBranchKeysFromTerritoryNames(scope.territory_terms)) keys.add(key);
  }
  if (keys.size === 0) {
    const user = await prisma.user.findFirst({
      where: { id: actor.userId, tenant_id: tenantId },
      select: { branch: true }
    });
    const key = normalizeBranchKey(user?.branch);
    if (key) keys.add(key);
  }
  return keys;
}

export function diaryRowAllowed(row: Pick<DealersDailyRow, "branch_key" | "name">, allowed: Set<string>): boolean {
  if (allowed.size === 0) return false;
  const key = normalizeBranchKey(row.branch_key);
  const name = normalizeBranchKey(row.name);
  if (key && allowed.has(key)) return true;
  if (name && allowed.has(name)) return true;
  for (const allowedKey of allowed) {
    if (allowedKey.length >= 4 && (key.includes(allowedKey) || name.includes(allowedKey))) return true;
  }
  return false;
}

function emptyTotals(): DealersDailyTotals {
  return {
    sum: 0,
    volume: 0,
    quantity: 0,
    planned_visits: 0,
    visited: 0,
    akb: 0,
    refusals: 0,
    not_visited: 0,
    photo_reports: 0,
    successful_visits_pct: 0,
    recommended_plan: 0,
    fact: 0,
    index_pct: 0
  };
}

export function filterDealersDailySnapshot(
  snapshot: DealersDailySnapshot,
  allowed: Set<string> | null
): DealersDailySnapshot {
  if (allowed == null) return snapshot;
  const rows = snapshot.rows.filter((row) => diaryRowAllowed(row, allowed));
  const totals = emptyTotals();
  for (const row of rows) {
    totals.sum += row.sum;
    totals.volume += row.volume;
    totals.quantity += row.quantity;
    totals.planned_visits += row.planned_visits;
    totals.visited += row.visited;
    totals.akb += row.akb;
    totals.refusals += row.refusals;
    totals.not_visited += row.not_visited;
    totals.photo_reports += row.photo_reports;
    totals.recommended_plan += row.recommended_plan;
    totals.fact += row.fact;
  }
  totals.successful_visits_pct = successVisitPct(totals.akb, totals.planned_visits);
  totals.index_pct = snapshot.totals.index_pct;
  return { date: snapshot.date, rows, totals };
}
