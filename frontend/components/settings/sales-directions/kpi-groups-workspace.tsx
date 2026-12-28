"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { api } from "@/lib/api";
import { usePermissions } from "@/lib/use-permissions";
import {
  firstMessagePerField,
  firstValidationUserHint,
  getZodFlattenFromApiErrorBody
} from "@/lib/api-validation-details";
import { getUserFacingError, withApiSupportLine } from "@/lib/error-utils";
import { STALE } from "@/lib/query-stale";
import { formatPersonDisplayName } from "@/lib/person-display";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { formatGroupedInteger } from "@/lib/format-numbers";
import { downloadXlsxSheet } from "@/lib/download-xlsx";
import { Pencil, RefreshCw } from "lucide-react";
import { SearchableMultiSelectPanel } from "@/components/ui/searchable-multi-select-panel";
import { KpiProductCategoryTreeSelect } from "@/components/settings/sales-directions/kpi-product-category-tree-select";
import { activeEmployeeRoles } from "@/components/settings/sales-directions/kpi-group-roles";
import { KpiGroupsBulkBar } from "@/components/settings/sales-directions/kpi-groups-bulk-bar";
import { KpiMemberRolePicker } from "@/components/settings/sales-directions/kpi-member-role-picker";
import { activeBranchNamesFromProfile, type BranchRefRow } from "@/lib/branch-options";
import { roleLabel } from "@/lib/payroll/payroll-api";

type KpiListRow = {
  id: number;
  name: string;
  code: string | null;
  sort_order: number;
  comment: string | null;
  is_active: boolean;
  products: { id: number; name: string; sku: string }[];
  agents: { id: number; fio: string; code: string | null; role: string }[];
  branch_keys: string[];
  product_total: number;
  agent_total: number;
};

type KpiDetail = {
  id: number;
  name: string;
  code: string | null;
  sort_order: number;
  comment: string | null;
  is_active: boolean;
  product_ids: number[];
  agent_user_ids: number[];
  branch_keys: string[];
};

type Props = { tenantSlug: string };

function pickZodLeaf(per: Record<string, string>, leaf: string): string | undefined {
  for (const [k, v] of Object.entries(per)) {
    if (k === leaf || k.endsWith(`.${leaf}`)) return v;
  }
  return undefined;
}

function withSmartCode(_code: string | null | undefined, name: string): string {
  return name.trim();
}

function TagOverflow({
  items,
  label,
  total
}: {
  items: { key: string; text: string }[];
  label: string;
  total: number;
}) {
  const more = Math.max(0, total - items.length);
  return (
    <div className="flex flex-wrap items-center gap-1">
      {items.map((x) => (
        <span key={x.key} className="max-w-[220px] truncate rounded bg-muted px-1.5 py-0.5 text-[11px]" title={x.text}>
          {x.text}
        </span>
      ))}
      {more > 0 ? (
        <span className="text-[10px] font-medium text-primary">
          ещё {formatGroupedInteger(more)} {label}
        </span>
      ) : null}
    </div>
  );
}

export function KpiGroupsWorkspace({ tenantSlug }: Props) {
  const canExport = usePermissions().has("settings.napravlenie_torgovli.export");
  const qc = useQueryClient();
  const [tab, setTab] = useState<"active" | "inactive">("active");
  const [roleTab, setRoleTab] = useState("agent");
  const [search, setSearch] = useState("");
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const [addOpen, setAddOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkErr, setBulkErr] = useState<string | null>(null);

  const listQ = useQuery({
    queryKey: ["kpi-groups", tenantSlug, tab],
    enabled: Boolean(tenantSlug),
    staleTime: STALE.list,
    queryFn: async () => {
      const params = new URLSearchParams();
      params.set("is_active", tab === "active" ? "true" : "false");
      const { data } = await api.get<{ data: KpiListRow[] }>(`/api/${tenantSlug}/kpi-groups?${params.toString()}`);
      return data.data;
    }
  });

  const createMut = useMutation({
    mutationFn: async (body: Record<string, unknown>) => {
      await api.post(`/api/${tenantSlug}/kpi-groups`, body);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["kpi-groups", tenantSlug] });
      void qc.invalidateQueries({ queryKey: ["products", tenantSlug] });
    }
  });

  const patchMut = useMutation({
    mutationFn: async ({ id, body }: { id: number; body: Record<string, unknown> }) => {
      await api.patch(`/api/${tenantSlug}/kpi-groups/${id}`, body);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["kpi-groups", tenantSlug] });
      void qc.invalidateQueries({ queryKey: ["products", tenantSlug] });
    }
  });

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rows = listQ.data ?? [];
    if (!q) return rows;
    return rows.filter((r) =>
      [r.name, r.code ?? "", r.comment ?? ""].join(" ").toLowerCase().includes(q)
    );
  }, [listQ.data, search]);

  const membersQ = useQuery({
    queryKey: ["kpi-member-options", tenantSlug],
    enabled: Boolean(tenantSlug),
    staleTime: STALE.reference,
    queryFn: async () => {
      const { data } = await api.get<{ data: Array<{ id: number; role: string }> }>(`/api/${tenantSlug}/kpi-groups/members`);
      return data.data;
    }
  });
  const roleOptions = useMemo(() => activeEmployeeRoles(membersQ.data ?? []), [membersQ.data]);
  useEffect(() => {
    if (roleOptions.length && !roleOptions.includes(roleTab)) setRoleTab(roleOptions[0]);
  }, [roleOptions, roleTab]);

  const total = filteredRows.length;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, pageCount);
  const pageRows = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredRows.slice(start, start + pageSize);
  }, [filteredRows, safePage, pageSize]);

  useEffect(() => setPage(1), [tab, search, pageSize]);

  const pageIds = pageRows.map((r) => r.id);
  const allPageSelected = pageIds.length > 0 && pageIds.every((id) => selected.has(id));

  const runBulk = async (body: Record<string, unknown>) => {
    setBulkBusy(true);
    setBulkErr(null);
    try {
      await api.post(`/api/${tenantSlug}/kpi-groups/bulk`, { ids: [...selected], ...body });
      setSelected(new Set());
      void qc.invalidateQueries({ queryKey: ["kpi-groups", tenantSlug] });
      void qc.invalidateQueries({ queryKey: ["products", tenantSlug] });
    } catch (e: unknown) {
      setBulkErr(getUserFacingError(e, "Групповая обработка не выполнена."));
      throw e;
    } finally {
      setBulkBusy(false);
    }
  };

  return (
    <>
      <div className="orders-hub-section orders-hub-section--table">
        <Card className="overflow-hidden rounded-none border-0 bg-transparent shadow-none hover:shadow-none">
          <CardContent className="p-0">
            <div className="flex flex-wrap items-end justify-between gap-2 border-b border-border bg-muted/25 px-3 py-0 sm:px-4">
              <div className="flex gap-1">
                <button
                  type="button"
                  className={cn(
                    "-mb-px border-b-2 px-3 py-2 text-sm font-medium",
                    tab === "active" ? "border-primary text-primary" : "border-transparent text-muted-foreground"
                  )}
                  onClick={() => {
                    setTab("active");
                    setSelected(new Set());
                    setBulkErr(null);
                  }}
                >
                  Активный
                </button>
                <button
                  type="button"
                  className={cn(
                    "-mb-px border-b-2 px-3 py-2 text-sm font-medium",
                    tab === "inactive" ? "border-primary text-primary" : "border-transparent text-muted-foreground"
                  )}
                  onClick={() => {
                    setTab("inactive");
                    setSelected(new Set());
                    setBulkErr(null);
                  }}
                >
                  Не активный
                </button>
              </div>
              <div className="flex flex-wrap gap-2 py-1">
                <Button type="button" size="sm" className="h-9" onClick={() => setAddOpen(true)}>
                  Добавить
                </Button>
              </div>
            </div>
            <div className="flex flex-wrap gap-1 border-b border-border bg-background px-3 py-2 sm:px-4">
              {roleOptions.map((id) => (
                <button
                  key={id}
                  type="button"
                  className={cn(
                    "rounded-md px-3 py-1 text-xs font-medium",
                    roleTab === id ? "bg-primary text-white" : "bg-muted text-muted-foreground hover:text-foreground"
                  )}
                  onClick={() => setRoleTab(id)}
                >
                  {roleLabel(id)} ({(membersQ.data ?? []).filter((a) => a.role === id).length})
                </button>
              ))}
            </div>

            <div
              className="table-toolbar flex min-w-0 flex-wrap items-end gap-2 border-b border-border/80 bg-muted/30 px-3 py-2 sm:px-4"
              role="toolbar"
              aria-label="Таблица: поиск и экспорт"
            >
              <label className="grid shrink-0 gap-1 text-xs font-medium text-foreground/85">
                <span className="leading-none">На стр.</span>
                <select
                  className="h-9 rounded-md border border-input bg-background px-2 text-xs"
                  value={pageSize}
                  onChange={(e) => setPageSize(Number.parseInt(e.target.value, 10))}
                >
                  {[10, 25, 50].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              <div className="relative min-w-[12rem] max-w-xs flex-1">
                <Input
                  placeholder="Поиск"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setSelected(new Set());
                    setBulkErr(null);
                  }}
                  className="h-9 w-full min-w-0 bg-background text-xs"
                />
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className={cn("h-9 shrink-0 text-xs", !canExport && "hidden")}
                onClick={() => {
                  const headers = ["Название", "Код", "Сортировка", "Продукты", "Сотрудники", "Филиалы", "Комментарий"];
                  const rows = filteredRows.map((r) => [
                    r.name,
                    r.code ?? "",
                    r.sort_order,
                    r.product_total,
                    r.agent_total,
                    (r.branch_keys ?? []).join(", "),
                    (r.comment ?? "").replace(/\n/g, " ")
                  ]);
                  downloadXlsxSheet(
                    `kpi_groups_${tab}_${new Date().toISOString().slice(0, 10)}.xlsx`,
                    "KPI группы",
                    headers,
                    rows
                  );
                }}
              >
                Excel
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-9 w-9 shrink-0"
                title="Обновить"
                onClick={() => void listQ.refetch()}
              >
                <RefreshCw className={cn("size-4", listQ.isFetching && "animate-spin")} />
              </Button>
            </div>

            {bulkErr ? <p className="px-3 py-2 text-xs text-destructive sm:px-4">{bulkErr}</p> : null}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[960px] text-xs">
          <thead className="app-table-thead">
            <tr>
              <th className="w-8 px-2 py-2">
                <input
                  type="checkbox"
                  checked={allPageSelected}
                  onChange={(e) => {
                    setSelected((prev) => {
                      const next = new Set(prev);
                      for (const id of pageIds) {
                        if (e.target.checked) next.add(id);
                        else next.delete(id);
                      }
                      return next;
                    });
                  }}
                  aria-label="Выбрать все на странице"
                />
              </th>
              <th className="px-2 py-2 text-left font-medium text-muted-foreground">Название</th>
              <th className="px-2 py-2 text-left font-medium text-muted-foreground">Код</th>
              <th className="px-2 py-2 text-left font-medium text-muted-foreground">Сортировка</th>
              <th className="px-2 py-2 text-left font-medium text-muted-foreground">Продукт</th>
              <th className="px-2 py-2 text-left font-medium text-muted-foreground">{roleLabel(roleTab)}</th>
              <th className="px-2 py-2 text-left font-medium text-muted-foreground">Филиал</th>
              <th className="px-2 py-2 text-left font-medium text-muted-foreground">Комментарий</th>
              <th className="w-12 px-2 py-2" />
            </tr>
          </thead>
          <tbody>
            {pageRows.map((r) => (
              <tr key={r.id} className="border-t even:bg-muted/20">
                <td className="px-2 py-2">
                  <input
                    type="checkbox"
                    checked={selected.has(r.id)}
                    onChange={(e) => {
                      setSelected((prev) => {
                        const next = new Set(prev);
                        if (e.target.checked) next.add(r.id);
                        else next.delete(r.id);
                        return next;
                      });
                    }}
                    aria-label={`Выбрать ${r.name}`}
                  />
                </td>
                <td className="px-2 py-2 font-medium">{r.name}</td>
                <td className="px-2 py-2 font-mono">{r.code ?? "—"}</td>
                <td className="px-2 py-2 tabular-nums">{formatGroupedInteger(r.sort_order)}</td>
                <td className="max-w-[220px] px-2 py-2">
                  <TagOverflow
                    items={r.products.map((p) => ({
                      key: String(p.id),
                      text: p.name.trim()
                    }))}
                    label="прод."
                    total={r.product_total}
                  />
                </td>
                <td className="min-w-[240px] px-2 py-2">
                  <TagOverflow
                    items={r.agents.filter((a) => a.role === roleTab).slice(0, 6).map((a) => ({
                      key: String(a.id),
                      text: withSmartCode(a.code, formatPersonDisplayName(a))
                    }))}
                    label="чел."
                    total={r.agents.filter((a) => a.role === roleTab).length}
                  />
                </td>
                <td className="max-w-[180px] px-2 py-2">
                  {(r.branch_keys ?? []).length === 0 ? (
                    <span className="text-muted-foreground">—</span>
                  ) : (
                    <TagOverflow
                      items={(r.branch_keys ?? []).map((name) => ({ key: name, text: name }))}
                      label="фил."
                      total={(r.branch_keys ?? []).length}
                    />
                  )}
                </td>
                <td className="max-w-[120px] truncate px-2 py-2 text-muted-foreground">{r.comment ?? "—"}</td>
                <td className="px-2 py-2">
                  <Button type="button" variant="ghost" size="icon-sm" title="Редактировать" onClick={() => setEditId(r.id)}>
                    <Pencil className="size-3.5 text-amber-600" />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/80 bg-muted/20 px-3 py-2 sm:px-4">
              <p className="text-xs text-muted-foreground">
                Показано{" "}
                {formatGroupedInteger(pageRows.length ? (safePage - 1) * pageSize + 1 : 0)} –{" "}
                {formatGroupedInteger((safePage - 1) * pageSize + pageRows.length)} /{" "}
                {formatGroupedInteger(total)}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  ‹
                </Button>
                <span className="text-xs tabular-nums">
                  {formatGroupedInteger(safePage)} / {formatGroupedInteger(pageCount)}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8"
                  disabled={safePage >= pageCount}
                  onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
                >
                  ›
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <KpiGroupsBulkBar
        tenantSlug={tenantSlug}
        count={selected.size}
        isActiveTab={tab === "active"}
        busy={bulkBusy}
        onToggleActive={() => void runBulk({ is_active: tab !== "active" }).catch(() => undefined)}
        onAddAgents={(ids) => runBulk({ add_agent_user_ids: ids })}
        onAddProducts={(ids) => runBulk({ add_product_ids: ids })}
        onAddBranches={(keys) => runBulk({ add_branch_keys: keys })}
        onClearSelection={() => setSelected(new Set())}
      />

      <KpiFormDialog
        mode="add"
        tenantSlug={tenantSlug}
        open={addOpen}
        onOpenChange={setAddOpen}
        saving={createMut.isPending}
        onSaveRequest={(body) => createMut.mutateAsync(body)}
      />
      <KpiFormDialog
        mode="edit"
        tenantSlug={tenantSlug}
        id={editId}
        open={editId != null}
        onOpenChange={(o) => !o && setEditId(null)}
        saving={patchMut.isPending}
        onSaveRequest={(body) => {
          if (editId == null) return Promise.reject(new Error("no id"));
          return patchMut.mutateAsync({ id: editId, body });
        }}
      />
    </>
  );
}

function KpiFormDialog({
  mode,
  tenantSlug,
  id,
  open,
  onOpenChange,
  saving,
  onSaveRequest
}: {
  mode: "add" | "edit";
  tenantSlug: string;
  id?: number | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  saving: boolean;
  onSaveRequest: (body: Record<string, unknown>) => Promise<void>;
}) {
  const detailQ = useQuery({
    queryKey: ["kpi-group-detail", tenantSlug, id],
    enabled: open && mode === "edit" && id != null && id > 0,
    queryFn: async () => {
      const { data } = await api.get<{ data: KpiDetail }>(`/api/${tenantSlug}/kpi-groups/${id}`);
      return data.data;
    }
  });

  const agentsQ = useQuery({
    queryKey: ["kpi-member-options", tenantSlug],
    enabled: open && Boolean(tenantSlug),
    staleTime: STALE.reference,
    queryFn: async () => {
      const { data } = await api.get<{ data: Array<{ id: number; fio: string; code: string | null; role: string; role_label: string }> }>(
        `/api/${tenantSlug}/kpi-groups/members`
      );
      return data.data;
    }
  });

  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [sort_order, setSort] = useState("0");
  const [comment, setComment] = useState("");
  const [is_active, setActive] = useState(true);
  const [prodSel, setProdSel] = useState<Set<number>>(new Set());
  const [agSel, setAgSel] = useState<Set<number>>(new Set());
  const [branchSel, setBranchSel] = useState<Set<string>>(new Set());
  const [agSearch, setAgSearch] = useState("");
  /** Accordion: bir vaqtda faqat bitta panel ochiq */
  const [openPicker, setOpenPicker] = useState<"products" | "agents" | "branches" | null>(null);
  const [serverFieldErrs, setServerFieldErrs] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<string | null>(null);

  /** Boshqa panel ochilganda «yopish» signalini e'tiborsiz qoldirish (mousedown race) */
  const setProductsOpen = (o: boolean) => {
    setOpenPicker((prev) => {
      if (o) return "products";
      return prev === "products" ? null : prev;
    });
  };
  const setAgentsOpen = (o: boolean) => {
    setOpenPicker((prev) => {
      if (o) return "agents";
      return prev === "agents" ? null : prev;
    });
  };
  const setBranchesOpen = (o: boolean) => {
    setOpenPicker((prev) => {
      if (o) return "branches";
      return prev === "branches" ? null : prev;
    });
  };

  const branchesQ = useQuery({
    queryKey: ["settings", "profile", tenantSlug, "kpi-branches"],
    enabled: open && Boolean(tenantSlug),
    staleTime: STALE.profile,
    queryFn: async () => {
      const { data } = await api.get<{ references?: { branches?: BranchRefRow[] } }>(
        `/api/${tenantSlug}/settings/profile`
      );
      return activeBranchNamesFromProfile(data.references?.branches);
    }
  });

  useEffect(() => {
    if (!open) return;
    setServerFieldErrs({});
    setMsg(null);
    setAgSearch("");
    setOpenPicker(null);
    if (mode === "add") {
      setName("");
      setCode("");
      setSort("0");
      setComment("");
      setActive(true);
      setProdSel(new Set());
      setAgSel(new Set());
      setBranchSel(new Set());
    }
  }, [open, mode]);

  const d = detailQ.data;
  useEffect(() => {
    if (!open || mode !== "edit" || !d) return;
    setServerFieldErrs({});
    setMsg(null);
    setName(d.name);
    setCode(d.code ?? "");
    setSort(String(d.sort_order));
    setComment(d.comment ?? "");
    setActive(d.is_active);
    setProdSel(new Set(d.product_ids));
    setAgSel(new Set(d.agent_user_ids));
    setBranchSel(new Set(d.branch_keys ?? []));
  }, [open, mode, d]);

  const agents = (agentsQ.data ?? []).filter(
    (a) => a.role !== "expeditor" || agSel.has(a.id)
  );

  const submit = async () => {
    setServerFieldErrs({});
    setMsg(null);
    const so = Number.parseInt(sort_order, 10);
    const body = {
      name: name.trim(),
      code: code.trim() || null,
      sort_order: Number.isFinite(so) ? so : 0,
      comment: comment.trim() || null,
      is_active,
      product_ids: Array.from(prodSel),
      agent_user_ids: Array.from(agSel),
      branch_keys: Array.from(branchSel)
    };
    try {
      await onSaveRequest(body);
      setServerFieldErrs({});
      setMsg(null);
      onOpenChange(false);
    } catch (e: unknown) {
      if (isAxiosError(e)) {
        const flat = getZodFlattenFromApiErrorBody(e.response?.data);
        if (flat) {
          const per = firstMessagePerField(flat);
          setServerFieldErrs(per);
          const top = flat.formErrors.map((s) => s.trim()).find(Boolean);
          const hint = firstValidationUserHint(flat);
          const line = top ?? hint ?? Object.values(per).find((m) => m.trim() !== "");
          setMsg(line ? withApiSupportLine(line, e) : getUserFacingError(e, "Ошибка сохранения."));
          return;
        }
        setServerFieldErrs({});
      } else {
        setServerFieldErrs({});
      }
      setMsg(getUserFacingError(e, "Ошибка сохранения."));
    }
  };

  const loadingEdit = mode === "edit" && detailQ.isLoading;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{mode === "add" ? "Добавить" : "Редактировать"}</DialogTitle>
        </DialogHeader>
        {loadingEdit ? (
          <p className="text-sm text-muted-foreground">Загрузка…</p>
        ) : (
          <div className="grid gap-3">
            {msg ? <p className="text-sm text-destructive">{msg}</p> : null}
            <label className="text-xs text-muted-foreground">
              Название
              <Input className="mt-1" value={name} onChange={(e) => setName(e.target.value)} placeholder="Название *" />
              {pickZodLeaf(serverFieldErrs, "name") ? (
                <p className="mt-1 text-xs text-destructive">{pickZodLeaf(serverFieldErrs, "name")}</p>
              ) : null}
            </label>
            <KpiProductCategoryTreeSelect
              tenantSlug={tenantSlug}
              selected={prodSel}
              onSelectedChange={setProdSel}
              open={openPicker === "products"}
              onOpenChange={setProductsOpen}
            />
            {pickZodLeaf(serverFieldErrs, "product_ids") ? (
              <p className="text-xs text-destructive">{pickZodLeaf(serverFieldErrs, "product_ids")}</p>
            ) : null}
            <div>
              <p className="mb-1 text-xs text-muted-foreground">Сотрудники</p>
              {openPicker === "agents" || agSel.size > 0 || agSearch ? (
                <KpiMemberRolePicker
                  people={agents}
                  selected={agSel}
                  onSelectedChange={setAgSel}
                  search={agSearch}
                  onSearchChange={setAgSearch}
                  loading={agentsQ.isFetching}
                />
              ) : (
                <button
                  type="button"
                  className="flex h-9 w-full items-center rounded-md border border-input bg-background px-2 text-left text-xs text-muted-foreground"
                  onClick={() => setAgentsOpen(true)}
                >
                  Нажмите, чтобы выбрать по ролям
                </button>
              )}
            </div>
            <SearchableMultiSelectPanel
              label="Филиалы"
              triggerPlaceholder="Нажмите, чтобы выбрать"
              searchPlaceholder="Поиск филиала"
              items={(branchesQ.data ?? []).map((name) => ({ id: name, title: name }))}
              selected={branchSel}
              onSelectedChange={setBranchSel}
              loading={branchesQ.isFetching}
              emptyMessage="Нет филиалов"
              maxListHeightClass="max-h-40"
              selectAllLabel="Выбрать все"
              clearVisibleLabel="Снять"
              inline
              open={openPicker === "branches"}
              onOpenChange={setBranchesOpen}
            />
            {pickZodLeaf(serverFieldErrs, "agent_user_ids") ? (
              <p className="text-xs text-destructive">{pickZodLeaf(serverFieldErrs, "agent_user_ids")}</p>
            ) : null}
            <label className="text-xs text-muted-foreground">
              Код
              <Input className="mt-1 font-mono" value={code} onChange={(e) => setCode(e.target.value)} maxLength={20} />
              <span className="text-[10px]">{code.length} / 20</span>
              {pickZodLeaf(serverFieldErrs, "code") ? (
                <p className="mt-1 text-xs text-destructive">{pickZodLeaf(serverFieldErrs, "code")}</p>
              ) : null}
            </label>
            <label className="text-xs text-muted-foreground">
              Сортировка
              <Input className="mt-1" type="number" value={sort_order} onChange={(e) => setSort(e.target.value)} />
              {pickZodLeaf(serverFieldErrs, "sort_order") ? (
                <p className="mt-1 text-xs text-destructive">{pickZodLeaf(serverFieldErrs, "sort_order")}</p>
              ) : null}
            </label>
            <label className="text-xs text-muted-foreground">
              Комментарий
              <textarea
                className="mt-1 min-h-[56px] w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
              />
              {pickZodLeaf(serverFieldErrs, "comment") ? (
                <p className="mt-1 text-xs text-destructive">{pickZodLeaf(serverFieldErrs, "comment")}</p>
              ) : null}
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={is_active} onChange={(e) => setActive(e.target.checked)} />
              Активный
            </label>
            {pickZodLeaf(serverFieldErrs, "is_active") ? (
              <p className="text-xs text-destructive">{pickZodLeaf(serverFieldErrs, "is_active")}</p>
            ) : null}
          </div>
        )}
        <DialogFooter>
          <Button
            type="button"
            className="w-full"
            disabled={saving || !name.trim() || loadingEdit}
            onClick={() => void submit()}
          >
            {mode === "add" ? "Добавить" : "Сохранить"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
