"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { SoftVoidConfirmDialog } from "@/components/shared/soft-void-confirm-dialog";
import { useAppConfirm } from "@/components/ui/app-confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  ClientsTemplateSelectField
} from "@/components/clients/clients-template-select-field";
import {
  joinMultiFilterValues,
  splitMultiFilterValues
} from "@/lib/client-filter-select-value";
import { GroupedNumberInput } from "@/components/ui/grouped-number-input";
import { ExpenseDetailDialog, type ExpenseDetail } from "@/components/expenses/expense-detail-dialog";
import { isPayrollExpense, PayrollExpenseSource } from "@/components/payroll/payroll-expense-source";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch, useTenant } from "@/lib/api-client";
import { isSoftVoidUiEnabled } from "@/lib/feature-flags";
import { formatNumberGrouped } from "@/lib/format-numbers";
import { STALE } from "@/lib/query-stale";
import {
  activeRefSelectOptions,
  refEntryLabelByStored,
} from "@/lib/profile-ref-entries";

interface Expense {
  id: number;
  expense_type: string;
  amount: string;
  currency: string;
  status: string;
  expense_date: string;
  agent_name: string | null;
  warehouse_name: string | null;
  created_by_name: string | null;
  deleted_at?: string | null;
  deleted_by_name?: string | null;
  source_type?: string | null;
  source_id?: number | null;
}

interface PnlReport {
  revenue: string;
  total_expenses_approved: string;
  total_expenses_draft: string;
  net_profit: string;
}

const typeMap: Record<string, string> = {
  transport: "Транспорт", marketing: "Маркетинг", rent: "Аренда", salary: "Зарплата",
  office: "Офис", other: "Прочее", payroll_advance: "Аванс", payroll_salary: "Зарплата (касса)",
  draft: "Черновик", approved: "Утверждён", rejected: "Отклонён"
};

type SettingsProfile = {
  references: {
    finance_category_entries?: unknown;
    currency_entries?: Array<{ code?: string; is_default?: boolean; active?: boolean }>;
  };
};

function pickDefaultCurrency(refs: SettingsProfile["references"] | undefined): string {
  const list = refs?.currency_entries;
  if (!Array.isArray(list)) return "UZS";
  const active = list.filter((c) => c && typeof c === "object" && (c as { active?: boolean }).active !== false);
  const def = active.find((c) => (c as { is_default?: boolean }).is_default);
  const row = (def ?? active[0]) as { code?: string } | undefined;
  const s = typeof row?.code === "string" ? row.code.trim().toUpperCase() : "";
  return s || "UZS";
}

export default function ExpensesPage() {
  const tenant = useTenant();
  const { confirm, dialog: confirmDialog } = useAppConfirm();
  const [loading, setLoading] = useState(true);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [pnl, setPnl] = useState<PnlReport | null>(null);
  const [statusFilter, setStatusFilter] = useState(""); // pipe-joined draft|approved|rejected
  const [showArchive, setShowArchive] = useState(false);
  const [voidTargetId, setVoidTargetId] = useState<number | null>(null);
  const [voidPending, setVoidPending] = useState(false);
  const [voidError, setVoidError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [newAmount, setNewAmount] = useState("");
  const [newType, setNewType] = useState("");
  const [newNote, setNewNote] = useState("");
  const [cashDeskId, setCashDeskId] = useState("");
  const [createBusy, setCreateBusy] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [detail, setDetail] = useState<ExpenseDetail | null>(null);
  const [categorySelectKey, setCategorySelectKey] = useState(0);

  const profileQ = useQuery({
    queryKey: ["settings", "profile", tenant, "expenses-page"],
    enabled: Boolean(tenant),
    staleTime: STALE.profile,
    queryFn: async () => apiFetch<SettingsProfile>(`/api/${tenant}/settings/profile`)
  });

  const cashDesksQ = useQuery({
    queryKey: ["cash-desks", tenant, "company-expense"],
    enabled: Boolean(tenant),
    staleTime: STALE.reference,
    queryFn: async () => {
      const data = await apiFetch<{ data: Array<{ id: number; name: string; is_active: boolean }> }>(
        `/api/${tenant}/cash-desks?is_active=true&limit=200&page=1`
      );
      return data.data.filter((d) => d.is_active);
    }
  });

  const financeCategoryOptions = useMemo(
    () => activeRefSelectOptions(profileQ.data?.references?.finance_category_entries),
    [profileQ.data]
  );

  const defaultCurrency = useMemo(
    () => pickDefaultCurrency(profileQ.data?.references),
    [profileQ.data]
  );

  const fetchAll = useCallback(async () => {
    try {
      setLoading(true);
      const statusParts = splitMultiFilterValues(statusFilter).filter((s) =>
        ["draft", "approved", "rejected"].includes(s)
      );
      const params = new URLSearchParams({
        page: String(page), limit: "20",
        ...(statusParts.length === 1
          ? { status: statusParts[0]! }
          : statusParts.length > 1
            ? { statuses: statusParts.join(",") }
            : {}),
        ...(showArchive ? { archive: "true" } : {})
      });
      const [data, pnlData] = await Promise.all([
        apiFetch<{ data?: Expense[]; total?: number }>(`/api/${tenant}/expenses?${params}`),
        apiFetch<PnlReport>(`/api/${tenant}/expenses/pnl`)
      ]);
      setExpenses(data.data ?? []);
      setTotal(data.total ?? 0);
      setPnl(pnlData);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, [tenant, page, statusFilter, showArchive]);

  useEffect(() => { void fetchAll(); }, [fetchAll]);

  const handleAction = async (id: number, action: string) => {
    await apiFetch(`/api/${tenant}/expenses/${id}/${action}`, { method: "POST", body: action === "reject" ? JSON.stringify({ note: "Rad etilgan" }) : undefined });
    fetchAll();
  };

  const openDetail = async (id: number) => {
    const row = await apiFetch<ExpenseDetail>(`/api/${tenant}/expenses/${id}`);
    setDetail(row);
  };

  const handleRestoreExpense = async (id: number) => {
    const ok = await confirm({
      title: "Восстановить",
      message: `Восстановить расход #${id}?`,
      confirmLabel: "Да",
      cancelLabel: "Нет",
      destructive: false
    });
    if (!ok) return;
    await apiFetch(`/api/${tenant}/expenses/${id}/restore`, { method: "POST" });
    fetchAll();
  };

  const handleConfirmVoidExpense = async (reason: string) => {
    if (voidTargetId == null) return;
    try {
      setVoidPending(true);
      setVoidError(null);
      const params = new URLSearchParams();
      if (reason.trim()) params.set("delete_reason_ref", reason.trim());
      const qs = params.toString();
      await apiFetch(`/api/${tenant}/expenses/${voidTargetId}${qs ? `?${qs}` : ""}`, { method: "DELETE" });
      setVoidTargetId(null);
      await fetchAll();
    } catch (e) {
      console.error(e);
      setVoidError("Не удалось перенести расход в архив.");
    } finally {
      setVoidPending(false);
    }
  };

  const expenseTypeLabel = useCallback(
    (stored: string) =>
      refEntryLabelByStored(profileQ.data?.references?.finance_category_entries, stored) ??
      typeMap[stored] ??
      stored,
    [profileQ.data]
  );

  const handleCreateExpense = async () => {
    const raw = newAmount.replace(/\s/g, "").replace(",", ".");
    const amount = Number(raw);
    if (!tenant || !Number.isFinite(amount) || amount <= 0) return;
    const t = newType.trim();
    if (!t) return;
    try {
      setCreateBusy(true);
      setCreateError(null);
      await apiFetch(`/api/${tenant}/expenses`, {
        method: "POST",
        body: JSON.stringify({
          expense_type: t,
          amount,
          currency: defaultCurrency,
          note: newNote.trim() || null,
          cash_desk_id: cashDeskId ? Number(cashDeskId) : null
        })
      });
      setNewAmount("");
      setNewType("");
      setNewNote("");
      setCashDeskId("");
      setCategorySelectKey((k) => k + 1);
      await fetchAll();
    } catch (e) {
      console.error(e);
      setCreateError("Не удалось создать расход. Проверьте сумму, кассу и тип. Зарплата и аванс при включённом модуле «Зарплата» проводятся оттуда.");
    } finally {
      setCreateBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Расходы</h1>

      {!showArchive ? (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Новый расход</CardTitle>
          <p className="text-xs text-muted-foreground">
            Тип — из справочника{" "}
            <Link href="/settings/reasons/finance-categories" className="text-primary underline-offset-4 hover:underline">
              «Категория доходов/расходов»
            </Link>
            ; если он пуст, тип можно ввести вручную ниже.
          </p>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="grid gap-1.5 sm:col-span-2">
            <Label>Тип / категория</Label>
            {financeCategoryOptions.length > 0 ? (
              <Select
                key={categorySelectKey}
                value={newType || undefined}
                onValueChange={(v) => setNewType(v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Выберите" />
                </SelectTrigger>
                <SelectContent>
                  {financeCategoryOptions.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <Input
                placeholder="например: транспорт, маркетинг"
                value={newType}
                onChange={(e) => setNewType(e.target.value)}
              />
            )}
          </div>
          <div className="grid gap-1.5">
            <Label>Сумма ({defaultCurrency})</Label>
            <GroupedNumberInput
              maxFractionDigits={2}
              placeholder="0"
              value={newAmount}
              onValueChange={setNewAmount}
            />
          </div>
          <div className="grid gap-1.5">
            <Label>Касса</Label>
            <Select value={cashDeskId || undefined} onValueChange={setCashDeskId}>
              <SelectTrigger>
                <SelectValue placeholder="Не выбрана" />
              </SelectTrigger>
              <SelectContent>
                {(cashDesksQ.data ?? []).map((d) => (
                  <SelectItem key={d.id} value={String(d.id)}>
                    {d.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5 sm:col-span-2 lg:col-span-1">
            <Label>Комментарий (необязательно)</Label>
            <Input value={newNote} onChange={(e) => setNewNote(e.target.value)} placeholder="—" />
          </div>
          {createError ? <p className="text-sm text-destructive sm:col-span-2 lg:col-span-4">{createError}</p> : null}
          <div className="flex items-end">
            <Button type="button" disabled={createBusy || !tenant} onClick={() => void handleCreateExpense()}>
              {createBusy ? "Отправка…" : "Создать как черновик"}
            </Button>
          </div>
        </CardContent>
      </Card>
      ) : null}

      {/* PnL Summary */}
      {!showArchive && pnl ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card><CardContent className="pt-6"><p className="text-sm text-muted-foreground">Выручка</p><p className="text-2xl font-bold tabular-nums">{formatNumberGrouped(pnl.revenue, { maxFractionDigits: 2 })}</p></CardContent></Card>
          <Card><CardContent className="pt-6"><p className="text-sm text-muted-foreground">Утверждённые расходы</p><p className="text-2xl font-bold tabular-nums text-orange-600">{formatNumberGrouped(pnl.total_expenses_approved, { maxFractionDigits: 2 })}</p></CardContent></Card>
          <Card><CardContent className="pt-6"><p className="text-sm text-muted-foreground">Черновые расходы</p><p className="text-2xl font-bold tabular-nums text-gray-500">{formatNumberGrouped(pnl.total_expenses_draft, { maxFractionDigits: 2 })}</p></CardContent></Card>
          <Card><CardContent className="pt-6"><p className="text-sm text-muted-foreground">Чистая прибыль</p><p className="text-2xl font-bold tabular-nums text-green-600">{formatNumberGrouped(pnl.net_profit, { maxFractionDigits: 2 })}</p></CardContent></Card>
        </div>
      ) : null}

      {/* Filters */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle>Список расходов</CardTitle>
            <div className="flex flex-wrap gap-2">
            <Select
              value={showArchive ? "archive" : "active"}
              onValueChange={(v: string) => {
                setShowArchive(v === "archive");
                setPage(1);
              }}
            >
              <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="active">Активные</SelectItem>
                {isSoftVoidUiEnabled() ? <SelectItem value="archive">Архив</SelectItem> : null}
              </SelectContent>
            </Select>
            <div className="w-56">
              <ClientsTemplateSelectField
                label="Статус"
                multi
                options={[
                  { value: "draft", label: "Черновик" },
                  { value: "approved", label: "Утверждён" },
                  { value: "rejected", label: "Отклонён" }
                ]}
                values={splitMultiFilterValues(statusFilter)}
                onChange={(v) => {
                  setStatusFilter(joinMultiFilterValues(v));
                  setPage(1);
                }}
              />
            </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? <div className="py-8 text-center">Загрузка…</div> : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Тип</TableHead>
                  <TableHead>Сумма</TableHead>
                  <TableHead>Агент</TableHead>
                  <TableHead>Статус</TableHead>
                  <TableHead>Дата</TableHead>
                  <TableHead>Склад</TableHead>
                  <TableHead className="text-right">Действия</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {expenses.length === 0 ? (
                  <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">Нет данных</TableCell></TableRow>
                ) : expenses.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell>{expenseTypeLabel(e.expense_type)}<PayrollExpenseSource sourceType={e.source_type} sourceId={e.source_id} /></TableCell>
                    <TableCell className="font-medium tabular-nums">{formatNumberGrouped(e.amount, { maxFractionDigits: 2 })} {e.currency}</TableCell>
                    <TableCell>{e.agent_name || "—"}</TableCell>
                    <TableCell>
                      <Badge className={
                        e.status === "approved" ? "bg-green-100 text-green-800" :
                        e.status === "rejected" ? "bg-red-100 text-red-800" :
                        "bg-yellow-100 text-yellow-800"
                      }>{typeMap[e.status] || e.status}</Badge>
                    </TableCell>
                    <TableCell>{new Date(e.expense_date).toLocaleDateString()}</TableCell>
                    <TableCell>{e.warehouse_name || "—"}</TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant="ghost" onClick={() => void openDetail(e.id)}>Подробнее</Button>
                      {isPayrollExpense(e.source_type) ? null : showArchive ? (
                        <Button size="sm" variant="outline" onClick={() => void handleRestoreExpense(e.id)}>
                          Восстановить
                        </Button>
                      ) : e.status === "draft" ? (
                        <div className="flex flex-wrap gap-1 justify-end">
                          <Button size="sm" variant="default" onClick={() => void handleAction(e.id, "approve")}>Подтвердить</Button>
                          <Button size="sm" variant="destructive" onClick={() => void handleAction(e.id, "reject")}>Отклонить</Button>
                          <Button size="sm" variant="outline" onClick={() => { setVoidError(null); setVoidTargetId(e.id); }}>В архив</Button>
                        </div>
                      ) : null}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          {total > 20 && (
            <div className="flex items-center justify-between mt-4">
              <span className="text-sm text-muted-foreground">Всего: {formatNumberGrouped(total, { maxFractionDigits: 0 })}</span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Назад</Button>
                <Button variant="outline" size="sm" disabled={page * 20 >= total} onClick={() => setPage((p) => p + 1)}>Далее</Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <SoftVoidConfirmDialog
        open={voidTargetId != null}
        onClose={() => {
          if (voidPending) return;
          setVoidTargetId(null);
          setVoidError(null);
        }}
        onConfirm={handleConfirmVoidExpense}
        title="Аннулировать расход"
        description="Расход будет перемещён в архив и может быть восстановлен позже."
        reasonRequired
        reasonPlaceholder="Причина"
        confirmLabel="В архив"
        pending={voidPending}
        error={voidError}
        consequences={["Запись исчезнет из активного списка", "P&L пересчитается без этого расхода"]}
      />
      <ExpenseDetailDialog
        open={detail != null}
        row={detail}
        typeLabel={expenseTypeLabel}
        statusLabel={(status) => typeMap[status] || status}
        onClose={() => setDetail(null)}
      />
      {confirmDialog}
    </div>
  );
}
