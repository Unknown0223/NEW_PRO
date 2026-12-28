"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { STALE } from "@/lib/query-stale";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SearchableMultiSelectPanel } from "@/components/ui/searchable-multi-select-panel";
import { KpiProductCategoryTreeSelect } from "@/components/settings/sales-directions/kpi-product-category-tree-select";
import { KpiMemberRolePicker } from "@/components/settings/sales-directions/kpi-member-role-picker";
import { activeBranchNamesFromProfile, type BranchRefRow } from "@/lib/branch-options";
import { cn } from "@/lib/utils";

type Member = { id: number; fio: string; code: string | null; role: string; role_label: string };

type Props = {
  tenantSlug: string;
  count: number;
  isActiveTab: boolean;
  busy: boolean;
  onToggleActive: () => void;
  onAddAgents: (ids: number[]) => Promise<void>;
  onAddProducts: (ids: number[]) => Promise<void>;
  onAddBranches: (keys: string[]) => Promise<void>;
  onClearSelection: () => void;
};

export function KpiGroupsBulkBar({
  tenantSlug,
  count,
  isActiveTab,
  busy,
  onToggleActive,
  onAddAgents,
  onAddProducts,
  onAddBranches,
  onClearSelection
}: Props) {
  const [kind, setKind] = useState<"agents" | "products" | "branches" | null>(null);
  const [agentSel, setAgentSel] = useState<Set<number>>(new Set());
  const [prodSel, setProdSel] = useState<Set<number>>(new Set());
  const [branchSel, setBranchSel] = useState<Set<string>>(new Set());
  const [agentSearch, setAgentSearch] = useState("");

  const membersQ = useQuery({
    queryKey: ["kpi-member-options", tenantSlug],
    enabled: kind === "agents" && Boolean(tenantSlug),
    staleTime: STALE.reference,
    queryFn: async () => {
      const { data } = await api.get<{ data: Member[] }>(`/api/${tenantSlug}/kpi-groups/members`);
      return data.data;
    }
  });

  const branchesQ = useQuery({
    queryKey: ["settings", "profile", tenantSlug, "kpi-branches"],
    enabled: kind === "branches" && Boolean(tenantSlug),
    staleTime: STALE.profile,
    queryFn: async () => {
      const { data } = await api.get<{ references?: { branches?: BranchRefRow[] } }>(
        `/api/${tenantSlug}/settings/profile`
      );
      return activeBranchNamesFromProfile(data.references?.branches);
    }
  });

  if (count <= 0) return null;

  const close = () => {
    setKind(null);
    setAgentSel(new Set());
    setProdSel(new Set());
    setBranchSel(new Set());
    setAgentSearch("");
  };

  return (
    <>
      <div className="fixed bottom-5 left-1/2 z-40 -translate-x-1/2">
        <div className="flex items-center gap-2 rounded-full border border-[color-mix(in_srgb,var(--salec-color-action-primary)_70%,transparent)] bg-white/95 py-2 pl-5 pr-3 shadow-[0_8px_30px_rgba(13,148,136,0.25)] backdrop-blur">
          <span className="mr-1 flex items-center gap-2 whitespace-nowrap text-sm font-semibold text-slate-700">
            Выбрано
            <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-[var(--salec-color-action-primary)] px-1.5 text-xs font-bold text-white">
              {count}
            </span>
          </span>
          <button
            type="button"
            disabled={busy}
            onClick={() => setKind("agents")}
            className="rounded-full px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-50"
          >
            Сотрудники
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => setKind("products")}
            className="rounded-full px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-50"
          >
            Продукты
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => setKind("branches")}
            className="rounded-full px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-50"
          >
            Филиалы
          </button>
          <button
            type="button"
            disabled={busy}
            title={isActiveTab ? "Деактивировать выбранные" : "Активировать выбранные"}
            onClick={onToggleActive}
            className={cn(
              "flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 disabled:opacity-50",
              isActiveTab ? "text-red-500 hover:bg-red-50" : "text-[var(--salec-color-action-primary)] hover:bg-[var(--salec-color-soft-success)]"
            )}
          >
            {isActiveTab ? "🚫" : "✔"}
          </button>
          <button
            type="button"
            onClick={onClearSelection}
            title="Снять выделение"
            className="flex h-7 w-7 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100"
          >
            ✕
          </button>
        </div>
      </div>

      <Dialog open={kind != null} onOpenChange={(o) => !o && close()}>
        <DialogContent className="max-h-[92vh] max-w-xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {kind === "agents" ? "Добавить сотрудников" : kind === "branches" ? "Добавить филиалы" : "Добавить продукты"}
            </DialogTitle>
          </DialogHeader>
          {kind === "agents" ? (
            <KpiMemberRolePicker
              people={membersQ.data ?? []}
              selected={agentSel}
              onSelectedChange={setAgentSel}
              search={agentSearch}
              onSearchChange={setAgentSearch}
              loading={membersQ.isFetching}
            />
          ) : kind === "branches" ? (
            <SearchableMultiSelectPanel
              label="Филиалы"
              searchPlaceholder="Поиск филиала"
              items={(branchesQ.data ?? []).map((name) => ({ id: name, title: name }))}
              selected={branchSel}
              onSelectedChange={setBranchSel}
              loading={branchesQ.isFetching}
              emptyMessage="Нет филиалов"
              maxListHeightClass="max-h-52"
              selectAllLabel="Выбрать все"
              clearVisibleLabel="Снять"
              inline
              open
            />
          ) : (
            <KpiProductCategoryTreeSelect
              tenantSlug={tenantSlug}
              selected={prodSel}
              onSelectedChange={setProdSel}
              open
            />
          )}
          <DialogFooter>
            <Button
              type="button"
              disabled={
                busy ||
                (kind === "agents" ? agentSel.size === 0 : kind === "branches" ? branchSel.size === 0 : prodSel.size === 0)
              }
              onClick={() => {
                const run =
                  kind === "agents"
                    ? onAddAgents([...agentSel])
                    : kind === "branches"
                      ? onAddBranches([...branchSel])
                      : onAddProducts([...prodSel]);
                void run.then(close);
              }}
            >
              Добавить к выбранным
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
