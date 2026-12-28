"use client";

import type { AgentRow } from "@/components/staff/agents-workspace";
import type { BonusStrategyScopeValue } from "@/components/bonus-strategies/bonus-strategy-scope-dialog";
import { api } from "@/lib/api";
import { branchLabelLookup, branchVisibleName } from "@/lib/branch-options";
import { staffPickerDisplayName } from "@/lib/person-display";
import { STALE } from "@/lib/query-stale";
import { useQuery } from "@tanstack/react-query";

type TradeDirRow = { id: number; name: string };

export function BonusStrategyScopeSummary({
  tenantSlug,
  scope
}: {
  tenantSlug: string | null;
  scope: BonusStrategyScopeValue;
}) {
  const profileQ = useQuery({
    queryKey: ["settings", "profile", tenantSlug, "bonus-strategy-scope-summary"],
    enabled: Boolean(tenantSlug) && scope.scope_branch_codes.length > 0,
    staleTime: STALE.profile,
    queryFn: async () => {
      const { data } = await api.get<{
        references?: { branches?: Array<{ name: string; code?: string | null; id?: string }> };
      }>(`/api/${tenantSlug}/settings/profile`);
      return data;
    }
  });
  const agentsQ = useQuery({
    queryKey: ["agents", tenantSlug, "bonus-strategy-scope-summary"],
    enabled: Boolean(tenantSlug) && scope.scope_agent_user_ids.length > 0,
    staleTime: STALE.list,
    queryFn: async () => {
      const q = new URLSearchParams({ is_active: "true" });
      const { data: body } = await api.get<{ data: AgentRow[] }>(`/api/${tenantSlug}/agents?${q}`);
      return body.data ?? [];
    }
  });
  const tradeDirQ = useQuery({
    queryKey: ["trade-directions", tenantSlug, "bonus-strategy-scope-summary"],
    enabled: Boolean(tenantSlug) && scope.scope_trade_direction_ids.length > 0,
    staleTime: STALE.list,
    queryFn: async () => {
      const { data } = await api.get<{ data: TradeDirRow[] }>(
        `/api/${tenantSlug}/trade-directions?is_active=true`
      );
      return data.data ?? [];
    }
  });

  const branchLookup = branchLabelLookup(profileQ.data?.references?.branches);
  const branchLabels = scope.scope_branch_codes
    .map((raw) => branchVisibleName(raw, branchLookup) || raw)
    .filter(Boolean);
  const agentById = new Map((agentsQ.data ?? []).map((a) => [a.id, a]));
  const agentLabels = scope.scope_agent_user_ids
    .map((id) => {
      const row = agentById.get(id);
      return row ? staffPickerDisplayName({ fio: row.fio, name: row.fio }) : "";
    })
    .filter(Boolean);
  const dirById = new Map((tradeDirQ.data ?? []).map((r) => [r.id, r.name]));
  const dirLabels = scope.scope_trade_direction_ids.map((id) => dirById.get(id)?.trim() || "").filter(Boolean);

  return (
    <ul className="mt-3 space-y-1.5 text-xs text-muted-foreground">
      {scope.scope_branch_codes.length > 0 ? (
        <li>
          <span className="font-medium text-foreground">Филиалы:</span> {branchLabels.join(", ")}
        </li>
      ) : null}
      {scope.scope_agent_user_ids.length > 0 ? (
        <li>
          <span className="font-medium text-foreground">Агенты:</span>{" "}
          {agentLabels.length ? agentLabels.join(", ") : `${scope.scope_agent_user_ids.length}`}
        </li>
      ) : null}
      {scope.scope_trade_direction_ids.length > 0 ? (
        <li>
          <span className="font-medium text-foreground">Направления:</span>{" "}
          {dirLabels.length ? dirLabels.join(", ") : `${scope.scope_trade_direction_ids.length}`}
        </li>
      ) : null}
    </ul>
  );
}
