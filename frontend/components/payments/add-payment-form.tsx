"use client";

import { Button, buttonVariants } from "@/components/ui/button";
import { DateTimePickerField } from "@/components/ui/datetime-popover";
import { FilterSelect } from "@/components/ui/filter-select";
import { GroupedNumberInput } from "@/components/ui/grouped-number-input";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";
import { createPaymentsBatch } from "@/lib/payments-batch";
import { newClientUuid } from "@/lib/client-uuid";
import type { ClientRow } from "@/lib/client-types";
import { useAuthStoreHydrated } from "@/lib/auth-store";
import { formatNumberGrouped } from "@/lib/format-numbers";
import { STALE } from "@/lib/query-stale";
import { useActiveTradeDirectionsCatalog } from "@/hooks/use-active-trade-directions-catalog";
import { cn } from "@/lib/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { getUserFacingError, withApiSupportLine } from "@/lib/error-utils";
import { firstValidationUserHint, getZodFlattenFromApiErrorBody } from "@/lib/api-validation-details";
import {
  defaultPaymentTypeValue,
  paymentMethodSelectOptions,
  type ProfilePaymentMethodEntry
} from "@/lib/payment-method-options";

function formatDueDate(iso: string): string {
  const ymd = iso.slice(0, 10);
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!m) return ymd;
  return `${m[3]}.${m[2]}.${m[1]}`;
}

type StaffPick = { id: number; fio: string; code?: string | null };

type CashDeskRow = { id: number; name: string; is_active: boolean };
type LinkageScope = {
  selected_agent_id: number | null;
  selected_cash_desk_id?: number | null;
  constrained: boolean;
  client_ids: number[];
  cash_desk_ids: number[];
};

type PaymentBlock = {
  key: string;
  paid_at_local: string;
  /** Snapshot direction id; bo‘sh = Без направления (null API ga) */
  trade_direction_id: string;
  cash_desk_id: string;
  payment_type: string;
  amount: string;
  note: string;
};

type AllocationMode = "cash" | "consignment" | "none";

type OpenAllocationOrder = {
  order_id: number;
  order_number: string;
  created_at: string;
  consignment_due_date: string | null;
  is_consignment: boolean;
  outstanding: string;
};

function newBlock(): PaymentBlock {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const local = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  return {
    key: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    paid_at_local: local,
    trade_direction_id: "",
    cash_desk_id: "",
    payment_type: "",
    amount: "",
    note: ""
  };
}

function toIsoFromLocal(local: string): string | undefined {
  if (!local?.trim()) return undefined;
  const d = new Date(local);
  if (Number.isNaN(d.getTime())) return undefined;
  return d.toISOString();
}

type Props = {
  tenantSlug: string;
  /** URL dan kelganda */
  initialClientId?: string;
  initialOrderId?: string;
  /** Klient tanlovi yopiq (masalan, vedoma sahifasidan) */
  lockedClientId?: string;
  lockedClientLabel?: string;
  /** Boshlang‘ich agent kartochkadan (vedoma) */
  initialLedgerAgentId?: number | null;
  onSuccess: () => void;
  onCancel?: () => void;
  embedded?: boolean;
};

export function AddPaymentForm({
  tenantSlug,
  initialClientId = "",
  initialOrderId = "",
  lockedClientId,
  lockedClientLabel,
  initialLedgerAgentId,
  onSuccess,
  onCancel,
  embedded = false
}: Props) {
  const hydrated = useAuthStoreHydrated();
  const qc = useQueryClient();
  const [clientId, setClientId] = useState(() =>
    lockedClientId?.trim() ? lockedClientId.trim() : initialClientId
  );
  const clientPickerLocked = Boolean(lockedClientId?.trim());

  useEffect(() => {
    const lid = lockedClientId?.trim();
    if (lid) setClientId(lid);
  }, [lockedClientId]);
  const [ledgerAgentUserId, setLedgerAgentUserId] = useState("");
  useEffect(() => {
    if (!clientPickerLocked) return;
    if (initialLedgerAgentId != null && initialLedgerAgentId > 0) {
      setLedgerAgentUserId(String(initialLedgerAgentId));
    } else {
      setLedgerAgentUserId("");
    }
  }, [clientPickerLocked, initialLedgerAgentId]);
  const [orderId, setOrderId] = useState(initialOrderId);
  const [agentFilterId, setAgentFilterId] = useState("");
  const [blocks, setBlocks] = useState<PaymentBlock[]>(() => [newBlock()]);
  const [formErr, setFormErr] = useState<string | null>(null);
  const [selectionNotice, setSelectionNotice] = useState<string | null>(null);
  const [allocationMode, setAllocationMode] = useState<AllocationMode>("none");
  const [selectedOrderIds, setSelectedOrderIds] = useState<number[]>([]);

  const clientsQ = useQuery({
    queryKey: ["clients", tenantSlug, "add-payment-form"],
    enabled: Boolean(tenantSlug) && hydrated,
    staleTime: STALE.list,
    queryFn: async () => {
      const { data } = await api.get<{ data: ClientRow[] }>(
        `/api/${tenantSlug}/clients?page=1&limit=500&is_active=true`
      );
      return data.data;
    }
  });

  const agentsQ = useQuery({
    queryKey: ["agents", tenantSlug, "add-payment-form"],
    enabled: Boolean(tenantSlug) && hydrated,
    staleTime: STALE.reference,
    queryFn: async () => {
      const { data } = await api.get<{ data: StaffPick[] }>(`/api/${tenantSlug}/agents?picker=1`);
      return data.data;
    }
  });

  const cashDesksQ = useQuery({
    queryKey: ["cash-desks", tenantSlug, "add-payment-form"],
    enabled: Boolean(tenantSlug) && hydrated,
    staleTime: STALE.reference,
    queryFn: async () => {
      const { data } = await api.get<{ data: CashDeskRow[] }>(
        `/api/${tenantSlug}/cash-desks?is_active=true&limit=200&page=1`
      );
      return data.data.filter((d) => d.is_active);
    }
  });

  const tradeDirectionsCatalog = useActiveTradeDirectionsCatalog(tenantSlug, "add-payment-form");
  const tradeDirectionRows = tradeDirectionsCatalog.rows;

  const selectedAgentIdNum = agentFilterId.trim() ? Number.parseInt(agentFilterId.trim(), 10) : NaN;
  const selectedCashDeskIdNum = useMemo(() => {
    const ids = Array.from(
      new Set(
        blocks
          .map((b) => Number.parseInt(b.cash_desk_id.trim(), 10))
          .filter((n) => Number.isFinite(n) && n > 0)
      )
    );
    return ids.length === 1 ? ids[0]! : NaN;
  }, [blocks]);
  const linkageQ = useQuery({
    queryKey: [
      "linkage-options",
      tenantSlug,
      "add-payment",
      Number.isFinite(selectedAgentIdNum) && selectedAgentIdNum > 0 ? selectedAgentIdNum : null,
      Number.isFinite(selectedCashDeskIdNum) && selectedCashDeskIdNum > 0 ? selectedCashDeskIdNum : null
    ],
    enabled: Boolean(tenantSlug) && hydrated,
    staleTime: STALE.reference,
    queryFn: async () => {
      if (
        (!Number.isFinite(selectedAgentIdNum) || selectedAgentIdNum < 1) &&
        (!Number.isFinite(selectedCashDeskIdNum) || selectedCashDeskIdNum < 1)
      ) {
        return null;
      }
      const params = new URLSearchParams();
      if (Number.isFinite(selectedAgentIdNum) && selectedAgentIdNum > 0) {
        params.set("selected_agent_id", String(selectedAgentIdNum));
      }
      if (Number.isFinite(selectedCashDeskIdNum) && selectedCashDeskIdNum > 0) {
        params.set("selected_cash_desk_id", String(selectedCashDeskIdNum));
      }
      const { data } = await api.get<{ data: LinkageScope }>(
        `/api/${tenantSlug}/linkage/options?${params.toString()}`
      );
      return data.data;
    }
  });

  const profileQ = useQuery({
    queryKey: ["settings", "profile", tenantSlug, "add-payment-refs"],
    enabled: Boolean(tenantSlug) && hydrated,
    staleTime: STALE.profile,
    queryFn: async () => {
      const { data } = await api.get<{
        references?: {
          payment_types?: string[];
          payment_method_entries?: ProfilePaymentMethodEntry[];
        };
      }>(`/api/${tenantSlug}/settings/profile`);
      return data.references ?? {};
    }
  });

  const filteredClients = useMemo(() => {
    const all = clientsQ.data ?? [];
    const scope = linkageQ.data;
    if (scope?.constrained) {
      const allowed = new Set(scope.client_ids);
      return all.filter((c) => allowed.has(c.id));
    }
    const aid = agentFilterId.trim() ? Number.parseInt(agentFilterId, 10) : NaN;
    if (!Number.isFinite(aid) || aid < 1) return all;
    return all.filter((c) => c.agent_id === aid);
  }, [clientsQ.data, linkageQ.data, agentFilterId]);
  const filteredCashDesks = useMemo(() => {
    const all = cashDesksQ.data ?? [];
    const scope = linkageQ.data;
    if (!scope?.constrained || scope.cash_desk_ids.length === 0) return all;
    const allowed = new Set(scope.cash_desk_ids);
    const hit = all.filter((d) => allowed.has(d.id));
    // Bo‘sh kesishma kassalarni yo‘qotmasin — operator katalogi qoladi.
    return hit.length > 0 ? hit : all;
  }, [cashDesksQ.data, linkageQ.data]);

  useEffect(() => {
    if (!clientId.trim()) return;
    if (!filteredClients.some((c) => String(c.id) === clientId)) {
      setClientId("");
      setSelectionNotice("Выбор клиента обновлён: неподходящее значение удалено.");
    }
  }, [clientId, filteredClients]);

  useEffect(() => {
    if (filteredCashDesks.length === 0) return;
    const allowed = new Set(filteredCashDesks.map((d) => String(d.id)));
    const only = filteredCashDesks.length === 1 ? String(filteredCashDesks[0]!.id) : null;
    setBlocks((prev) => {
      let changed = false;
      const next = prev.map((b) => {
        if (!b.cash_desk_id.trim()) {
          if (!only) return b;
          changed = true;
          return { ...b, cash_desk_id: only };
        }
        if (allowed.has(b.cash_desk_id.trim())) return b;
        changed = true;
        return { ...b, cash_desk_id: only ?? "" };
      });
      if (changed && !only) {
        setSelectionNotice("Выбор кассы обновлён: неподходящие значения удалены.");
      }
      return changed ? next : prev;
    });
  }, [filteredCashDesks]);

  const paySelectOpts = useMemo(
    () => paymentMethodSelectOptions(profileQ.data, profileQ.data?.payment_types),
    [profileQ.data]
  );
  const defaultPayType = useMemo(() => defaultPaymentTypeValue(paySelectOpts), [paySelectOpts]);
  const orderAllocQ = useQuery({
    queryKey: [
      "payment-open-orders",
      tenantSlug,
      clientId,
      agentFilterId,
      allocationMode
    ],
    enabled:
      Boolean(tenantSlug) &&
      hydrated &&
      Boolean(clientId.trim()) &&
      (allocationMode === "cash" || allocationMode === "consignment"),
    staleTime: STALE.detail,
    queryFn: async () => {
      const params = new URLSearchParams({ client_id: clientId.trim(), mode: allocationMode });
      if (agentFilterId.trim()) params.set("agent_id", agentFilterId.trim());
      const { data } = await api.get<{ data: OpenAllocationOrder[] }>(
        `/api/${tenantSlug}/payments/open-orders?${params.toString()}`
      );
      return data.data;
    }
  });

  useEffect(() => {
    setSelectedOrderIds([]);
  }, [allocationMode, clientId, agentFilterId]);

  const submitMut = useMutation({
    mutationFn: async () => {
      const cid = Number.parseInt(clientId, 10);
      if (!Number.isFinite(cid) || cid < 1) throw new Error("NO_CLIENT");
      const oidRaw = orderId.trim();
      const oid = oidRaw ? Number.parseInt(oidRaw, 10) : null;
      const order_id =
        oid != null && Number.isFinite(oid) && oid > 0 ? oid : null;

      const filterAgentRaw = agentFilterId.trim();
      const filterAgentParsed = filterAgentRaw ? Number.parseInt(filterAgentRaw, 10) : NaN;
      const filterAgentId =
        Number.isFinite(filterAgentParsed) && filterAgentParsed > 0 ? filterAgentParsed : undefined;

      const laRawLocked = ledgerAgentUserId.trim();
      const laParsedLocked = laRawLocked ? Number.parseInt(laRawLocked, 10) : NaN;
      const ledgerFromCard =
        clientPickerLocked && Number.isFinite(laParsedLocked) && laParsedLocked > 0
          ? laParsedLocked
          : undefined;
      // Agent majburiy: filtr yoki vedoma kartasidagi agent.
      const ledger_agent_id = filterAgentId ?? ledgerFromCard;
      if (ledger_agent_id == null) throw new Error("NO_AGENT");

      const payloads: Array<{
        client_id: number;
        order_id: number | null;
        amount: number;
        payment_type: string;
        note: string | null;
        cash_desk_id: number | null;
        paid_at: string | undefined;
        ledger_agent_id?: number;
        allocation_mode: AllocationMode;
        allocation_order_ids?: number[];
        allocation_agent_id?: number;
        client_uuid?: string;
        trade_direction_id: number | null;
      }> = [];

      for (const b of blocks) {
        const amt = Number.parseFloat(b.amount.replace(/\s/g, "").replace(",", "."));
        if (!Number.isFinite(amt) || amt <= 0) continue;
        const pt = (b.payment_type || defaultPayType).trim();
        if (!pt) throw new Error("payment_type");
        const note = b.note.trim() || null;
        const deskRaw = b.cash_desk_id.trim();
        const deskId = deskRaw ? Number.parseInt(deskRaw, 10) : NaN;
        if (!Number.isFinite(deskId) || deskId < 1) throw new Error("NO_CASH_DESK");
        const cash_desk_id = deskId;
        const paid_at = toIsoFromLocal(b.paid_at_local);
        const tdRaw = b.trade_direction_id.trim();
        const tdParsed = tdRaw ? Number.parseInt(tdRaw, 10) : NaN;
        const trade_direction_id =
          Number.isFinite(tdParsed) && tdParsed > 0 ? tdParsed : null;
        payloads.push({
          client_id: cid,
          order_id,
          amount: amt,
          payment_type: pt,
          note,
          cash_desk_id,
          paid_at,
          allocation_mode: allocationMode,
          client_uuid: newClientUuid(),
          trade_direction_id,
          ...(selectedOrderIds.length > 0 ? { allocation_order_ids: selectedOrderIds } : {}),
          ledger_agent_id,
          ...(filterAgentId != null ? { allocation_agent_id: filterAgentId } : {})
        });
      }

      if (payloads.length === 0) throw new Error("NO_LINES");

      await createPaymentsBatch(tenantSlug, payloads);
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["payments", tenantSlug] });
      await qc.invalidateQueries({ queryKey: ["dashboard-stats", tenantSlug] });
      await qc.invalidateQueries({ queryKey: ["client-balance-ledger", tenantSlug] });
      onSuccess();
    },
    onError: (e: unknown) => {
      if (e instanceof Error && e.message === "NO_CLIENT") {
        setFormErr("Выберите клиента.");
        return;
      }
      if (e instanceof Error && e.message === "NO_AGENT") {
        setFormErr("Выберите агента.");
        return;
      }
      if (e instanceof Error && e.message === "NO_LINES") {
        setFormErr("Добавьте хотя бы одну строку с суммой.");
        return;
      }
      if (e instanceof Error && e.message === "payment_type") {
        setFormErr("Выберите способ оплаты.");
        return;
      }
      if (e instanceof Error && e.message === "NO_CASH_DESK") {
        setFormErr("Выберите кассу.");
        return;
      }
      if (axios.isAxiosError(e)) {
        const data = e.response?.data as { error?: string; message?: string } | undefined;
        const code = data?.error;
        if (code === "DOCUMENT_EDIT_PERIOD_LOCKED" || code === "DocumentEditPeriodLocked") {
          setFormErr(
            data?.message?.trim() ||
              "Период закрыт: дата оплаты вне разрешённого окна. Открыть доступ может администратор."
          );
          return;
        }
        if (code === "CashDeskRequired") {
          setFormErr("Выберите кассу.");
          return;
        }
        if (code === "BadCashDesk") {
          setFormErr("Указана несуществующая или неактивная касса.");
          return;
        }
        if (code === "BadOrder") {
          setFormErr("Заказ не найден или не принадлежит клиенту.");
          return;
        }
        if (code === "BadLedgerAgent") {
          setFormErr("Указан несуществующий или неактивный агент.");
          return;
        }
        if (code === "LedgerAgentRequired") {
          setFormErr(data?.message?.trim() || "Выберите агента.");
          return;
        }
        const flat = getZodFlattenFromApiErrorBody(e.response?.data);
        if (flat) {
          const hint = firstValidationUserHint(flat);
          setFormErr(
            hint
              ? withApiSupportLine(`Tekshiruv: ${hint}`, e)
              : withApiSupportLine(getUserFacingError(e, "Не удалось сохранить платёж."), e)
          );
          return;
        }
      }
      setFormErr(getUserFacingError(e, "Не удалось сохранить платёж."));
    }
  });

  const updateBlock = useCallback((key: string, patch: Partial<PaymentBlock>) => {
    setBlocks((prev) => prev.map((b) => (b.key === key ? { ...b, ...patch } : b)));
  }, []);

  const addBlock = useCallback(() => {
    setBlocks((prev) => [...prev, newBlock()]);
  }, []);

  const removeBlock = useCallback((key: string) => {
    setBlocks((prev) => (prev.length <= 1 ? prev : prev.filter((b) => b.key !== key)));
  }, []);

  return (
    <div className="space-y-6">
      {formErr ? (
        <p className="text-sm text-destructive" role="alert">
          {formErr}
        </p>
      ) : null}
      {selectionNotice ? (
        <p className="text-sm text-amber-700 dark:text-amber-300" role="status">
          {selectionNotice}
        </p>
      ) : null}

      <div className="space-y-4">
        {clientPickerLocked ? (
          <>
            <div className="rounded-lg border border-border bg-muted/25 px-3 py-2.5 text-sm">
              <span className="text-muted-foreground">Клиент: </span>
              <span className="font-medium text-foreground">
                {lockedClientLabel?.trim() || `ID ${lockedClientId?.trim()}`}
              </span>
            </div>
            <div className="space-y-2">
              <Label htmlFor="add-pay-ledger-agent" className="text-sm font-medium">
                Агент <span className="text-destructive">*</span>
              </Label>
              <FilterSelect
                id="add-pay-ledger-agent"
                className="flex h-10 w-full min-w-0 rounded-md border border-input bg-background px-2 text-sm"
                emptyLabel="Выберите агента"
                value={ledgerAgentUserId}
                onChange={(e) => {
                  setLedgerAgentUserId(e.target.value);
                  setFormErr(null);
                }}
                disabled={submitMut.isPending}
              >
                {(agentsQ.data ?? []).map((a) => (
                  <option key={a.id} value={String(a.id)}>
                    {a.fio}
                  </option>
                ))}
              </FilterSelect>
            </div>
          </>
        ) : (
          <div className="space-y-2">
            <Label>Клиент</Label>
            <FilterSelect
              data-testid="new-payment-client"
              className="flex h-10 w-full min-w-0 rounded-md border border-input bg-background px-2 text-sm"
              emptyLabel="Выберите клиента"
              value={clientId}
              onChange={(e) => {
                const next = e.target.value;
                setClientId(next);
                setFormErr(null);
                const cid = Number.parseInt(next, 10);
                const row = (clientsQ.data ?? []).find((c) => c.id === cid);
                if (row?.agent_id != null && row.agent_id > 0 && !agentFilterId.trim()) {
                  setAgentFilterId(String(row.agent_id));
                }
              }}
              disabled={submitMut.isPending || clientsQ.isLoading}
            >
              {filteredClients.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.name}
                  {c.phone ? ` · ${c.phone}` : ""}
                </option>
              ))}
            </FilterSelect>
          </div>
        )}

        <div className={cn("grid grid-cols-1 gap-4", !clientPickerLocked && "md:grid-cols-2")}>
          {!clientPickerLocked ? (
            <div className="space-y-2">
              <Label className="leading-snug">
                Агент <span className="text-destructive">*</span>
              </Label>
              <p className="text-xs text-muted-foreground">
                Обязательно. Сужает список клиентов и фиксируется в оплате (ведомость).
              </p>
              <FilterSelect
                className="flex h-10 w-full min-w-0 rounded-md border border-input bg-background px-2 text-sm"
                emptyLabel="Выберите агента"
                value={agentFilterId}
                onChange={(e) => {
                  const nextAgent = e.target.value;
                  setAgentFilterId(nextAgent);
                  setFormErr(null);
                  const aid = nextAgent.trim() ? Number.parseInt(nextAgent, 10) : NaN;
                  const all = clientsQ.data ?? [];
                  const nextFiltered =
                    !Number.isFinite(aid) || aid < 1 ? all : all.filter((c) => c.agent_id === aid);
                  setClientId((prev) => {
                    const cid = Number.parseInt(prev, 10);
                    if (!Number.isFinite(cid) || cid < 1) return prev;
                    return nextFiltered.some((c) => c.id === cid) ? prev : "";
                  });
                }}
                disabled={submitMut.isPending}
              >
                {(agentsQ.data ?? []).map((a) => (
                  <option key={a.id} value={String(a.id)}>
                    {a.fio}
                  </option>
                ))}
              </FilterSelect>
            </div>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="add-pay-order">ID заказа (необязательно)</Label>
            <Input
              id="add-pay-order"
              inputMode="numeric"
              className="h-10 bg-background"
              placeholder="Например, 384"
              value={orderId}
              onChange={(e) => setOrderId(e.target.value)}
              disabled={submitMut.isPending}
            />
            <p className="text-xs text-muted-foreground">Числовой ID заказа, не номер документа.</p>
          </div>
        </div>

        <div className="space-y-2 rounded-lg border border-border/70 bg-muted/20 p-3">
          <Label htmlFor="add-pay-allocation-mode">Режим закрытия заказов</Label>
          <FilterSelect
            id="add-pay-allocation-mode"
            className="flex h-10 w-full min-w-0 rounded-md border border-input bg-background px-2 text-sm"
            emptyLabel="Режим"
            value={allocationMode}
            onChange={(e) => setAllocationMode(e.target.value as AllocationMode)}
            disabled={submitMut.isPending}
          >
            <option value="none">Не выбирать (авто: сначала наличные, потом консигнация)</option>
            <option value="cash">Наличные</option>
            <option value="consignment">Консигнация</option>
          </FilterSelect>
          {allocationMode === "none" ? (
            <p className="text-xs text-muted-foreground">
              Автораспределение: сначала старые долги по наличным, затем по консигнации, остаток уйдёт в предоплату.
            </p>
          ) : orderAllocQ.isLoading ? (
            <p className="text-xs text-muted-foreground">Загрузка открытых заказов…</p>
          ) : (
            <div className="max-h-44 overflow-auto rounded-md border bg-background">
              <table className="w-full text-xs">
                <thead className="app-table-thead">
                  <tr>
                    <th className="px-2 py-1.5 text-left">ID</th>
                    <th className="px-2 py-1.5 text-left">Тип</th>
                    <th className="px-2 py-1.5 text-left">Срок</th>
                    <th className="px-2 py-1.5 text-right">Долг</th>
                  </tr>
                </thead>
                <tbody>
                  {(orderAllocQ.data ?? []).length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-2 py-2 text-center text-muted-foreground">
                        Открытых заказов нет
                      </td>
                    </tr>
                  ) : (
                    (orderAllocQ.data ?? []).map((o) => {
                      const checked = selectedOrderIds.includes(o.order_id);
                      const due = formatDueDate(o.consignment_due_date ?? o.created_at);
                      return (
                        <tr key={o.order_id} className="border-t">
                          <td className="px-2 py-1.5">
                            <label className="inline-flex cursor-pointer items-center gap-2">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  setSelectedOrderIds((prev) =>
                                    e.target.checked
                                      ? [...prev, o.order_id]
                                      : prev.filter((id) => id !== o.order_id)
                                  );
                                }}
                                disabled={submitMut.isPending}
                              />
                              <span className="tabular-nums font-medium">{o.order_id}</span>
                            </label>
                          </td>
                          <td className="px-2 py-1.5 whitespace-nowrap">
                            {o.is_consignment ? "Консигнация" : "Наличные"}
                          </td>
                          <td className="px-2 py-1.5 tabular-nums whitespace-nowrap">{due}</td>
                          <td className="px-2 py-1.5 text-right tabular-nums">
                            {formatNumberGrouped(o.outstanding, { maxFractionDigits: 2 })}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <div className="space-y-5">
        {blocks.map((b, index) => (
          <div
            key={b.key}
            className={cn(
              "relative rounded-xl border p-4 shadow-sm transition-colors",
              index > 0
                ? "border-primary/20 bg-muted/30 ring-1 ring-border/60"
                : "border-border bg-card"
            )}
          >
            <div className="mb-4 flex items-center justify-between gap-2 border-b border-border/60 pb-3">
              <h3 className="text-sm font-semibold text-foreground">
                Оплата{blocks.length > 1 ? ` · ${index + 1}` : ""}
              </h3>
              {blocks.length > 1 ? (
                <button
                  type="button"
                  className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-destructive hover:underline"
                  onClick={() => removeBlock(b.key)}
                  disabled={submitMut.isPending}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Удалить
                </button>
              ) : null}
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Дата оплаты</Label>
                <DateTimePickerField
                  value={b.paid_at_local}
                  onChange={(next) => updateBlock(b.key, { paid_at_local: next })}
                  disabled={submitMut.isPending}
                  className="w-full"
                  timePlacement="side"
                />
                <p className="text-[11px] leading-snug text-muted-foreground">
                  Если дата вне разрешённого окна — прошлое или будущее (настройка «Ограничение
                  периода»), сохранение будет запрещено с пояснением. Администратор может временно
                  открыть доступ.
                </p>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Направление *</Label>
                <FilterSelect
                  className="flex h-10 w-full rounded-md border border-input bg-background px-2 text-sm"
                  emptyLabel="Без направления"
                  value={b.trade_direction_id}
                  onChange={(e) => updateBlock(b.key, { trade_direction_id: e.target.value })}
                  disabled={submitMut.isPending}
                >
                  {tradeDirectionRows.map((td) => (
                    <option key={td.id ?? td.name} value={td.id != null ? String(td.id) : ""}>
                      {td.name}
                    </option>
                  ))}
                </FilterSelect>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Касса *</Label>
                <FilterSelect
                  className="flex h-10 w-full rounded-md border border-input bg-background px-2 text-sm"
                  emptyLabel="Выберите кассу"
                  value={b.cash_desk_id}
                  onChange={(e) => updateBlock(b.key, { cash_desk_id: e.target.value })}
                  disabled={submitMut.isPending}
                >
                  {filteredCashDesks.map((d) => (
                    <option key={d.id} value={String(d.id)}>
                      {d.name}
                    </option>
                  ))}
                </FilterSelect>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Способ оплаты</Label>
                <FilterSelect
                  className="flex h-10 w-full rounded-md border border-input bg-background px-2 text-sm"
                  emptyLabel="Тип"
                  value={b.payment_type || defaultPayType}
                  onChange={(e) => updateBlock(b.key, { payment_type: e.target.value })}
                  disabled={submitMut.isPending}
                >
                  {paySelectOpts.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </FilterSelect>
              </div>
              <div className="space-y-1.5 sm:col-span-2 lg:col-span-2">
                <Label className="text-xs text-muted-foreground">Сумма</Label>
                <GroupedNumberInput
                  data-testid={index === 0 ? "new-payment-amount" : undefined}
                  className="h-10 bg-background"
                  placeholder="0"
                  maxFractionDigits={2}
                  value={b.amount}
                  onValueChange={(v) => updateBlock(b.key, { amount: v })}
                  disabled={submitMut.isPending}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
                <Label className="text-xs text-muted-foreground">Комментарий</Label>
                <textarea
                  className="min-h-[80px] w-full resize-y rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                  placeholder="Текст комментария…"
                  value={b.note}
                  onChange={(e) => updateBlock(b.key, { note: e.target.value })}
                  disabled={submitMut.isPending}
                />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="gap-1.5"
          disabled={submitMut.isPending}
          onClick={() => addBlock()}
        >
          <Plus className="h-4 w-4" />
          Добавить строку оплаты
        </Button>
        <p className="max-w-xl text-xs leading-relaxed text-muted-foreground">
          Вложения к оплате (фото чека, скан) появятся в следующей версии — отдельная кнопка не нужна, данные
          сохраняются по кнопке «Добавить».
        </p>
      </div>

      <div className="flex flex-wrap gap-2 border-t border-border pt-4">
        {embedded ? (
          <Link href="/payments" className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}>
            ← К списку
          </Link>
        ) : onCancel ? (
          <Button type="button" variant="outline" onClick={onCancel} disabled={submitMut.isPending}>
            Отмена
          </Button>
        ) : null}
        <Button
          type="button"
          data-testid="new-payment-submit"
          className="min-w-[10rem]"
          disabled={submitMut.isPending}
          onClick={() => {
            setFormErr(null);
            submitMut.mutate();
          }}
        >
          {submitMut.isPending ? "Сохранение…" : "Добавить"}
        </Button>
      </div>
    </div>
  );
}
