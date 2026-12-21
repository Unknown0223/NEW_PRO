"use client";

import { HistoryDrawer } from "@/components/history/history-drawer";
import { DeletePaymentModal } from "@/components/payments/client-payments/delete-payment-modal";
import { RestorePaymentModal } from "@/components/payments/client-payments/restore-payment-modal";
import { formatPaymentMoney } from "@/components/payments/client-payments/template-ui";
import { PageShell } from "@/components/dashboard/page-shell";
import { PaymentAllocateDialog } from "@/components/payments/payment-allocate-dialog";
import {
  PaymentHistoryApproveModal,
  PaymentHistoryPrintModal,
  PaymentHistoryRejectModal
} from "@/components/payments/payment-history-detail/payment-history-detail-modals";
import { PaymentHistoryDetailSkeleton } from "@/components/payments/payment-history-detail/payment-history-detail-skeleton";
import {
  buildPaymentHistoryVersions,
  paymentHistoryAuditMeta,
  type PaymentHistoryAuditEvent
} from "@/components/payments/payment-history-detail/build-payment-history-versions";
import { PaymentHistoryAllocationsSection } from "@/components/payments/payment-history-detail/payment-history-allocations-section";
import { PaymentHistoryAuditSection } from "@/components/payments/payment-history-detail/payment-history-audit-section";
import { formatPaymentHistoryDateTime } from "@/components/payments/payment-history-detail/payment-history-detail-utils";
import { PaymentHistoryPageHeader } from "@/components/payments/payment-history-detail/payment-history-page-header";
import { PaymentHistoryVersionsTable } from "@/components/payments/payment-history-detail/payment-history-versions-table";
import { buttonVariants } from "@/components/ui/button-variants";
import { api } from "@/lib/api";
import {
  paymentMethodSelectOptions,
  resolvePaymentMethodDisplayLabel,
  type ProfilePaymentMethodEntry
} from "@/lib/payment-method-options";
import { useAuthStore, useAuthStoreHydrated, useEffectiveRole } from "@/lib/auth-store";
import { useEntityHistory } from "@/lib/use-entity-history";
import { usePermissions } from "@/lib/use-permissions";
import type { PaymentDetailPayload } from "@/lib/payment-detail-types";
import { STALE } from "@/lib/query-stale";
import { cn } from "@/lib/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, History, Printer, Split, Trash2, XCircle } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";

export function PaymentHistoryDetailWorkspace() {
  const params = useParams();
  const raw = params.id;
  const idStr = Array.isArray(raw) ? raw[0] : raw;
  const paymentId = Number.parseInt(idStr ?? "", 10);
  const tenantSlug = useAuthStore((s) => s.tenantSlug);
  const hydrated = useAuthStoreHydrated();
  const effectiveRole = useEffectiveRole();
  const qc = useQueryClient();

  const [allocateOpen, setAllocateOpen] = useState(false);
  const [approveOpen, setApproveOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [printOpen, setPrintOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  const invalid = !Number.isFinite(paymentId) || paymentId < 1;
  const canDelete = effectiveRole === "admin";
  const { has } = usePermissions();
  const canAllocate = has("cash.oplaty_klientov.update");
  const canApprove = has("cash.oplaty_klientov.approve");

  const detailQ = useQuery({
    queryKey: ["payment-detail", tenantSlug, paymentId],
    enabled: Boolean(tenantSlug) && hydrated && !invalid,
    staleTime: STALE.detail,
    queryFn: async () => {
      const { data } = await api.get<PaymentDetailPayload>(`/api/${tenantSlug}/payments/${paymentId}`);
      return data;
    }
  });

  const invalidateDetail = () => {
    void qc.invalidateQueries({ queryKey: ["payments", tenantSlug] });
    void qc.invalidateQueries({ queryKey: ["dashboard-stats", tenantSlug] });
    void qc.invalidateQueries({ queryKey: ["payment-detail", tenantSlug, paymentId] });
    void qc.invalidateQueries({ queryKey: ["client-balance-ledger", tenantSlug] });
  };

  const confirmMut = useMutation({
    mutationFn: async () => {
      await api.post(`/api/${tenantSlug}/payments/${paymentId}/confirm`);
    },
    onSuccess: () => {
      setApproveOpen(false);
      invalidateDetail();
    }
  });

  const rejectMut = useMutation({
    mutationFn: async (reason: string) => {
      await api.post(`/api/${tenantSlug}/payments/${paymentId}/reject`, { reason });
    },
    onSuccess: () => {
      setRejectOpen(false);
      invalidateDetail();
    }
  });

  const profileQ = useQuery({
    queryKey: ["settings-profile", tenantSlug, "payment-history"],
    enabled: Boolean(tenantSlug) && hydrated,
    staleTime: STALE.reference,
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
  const methodLabel = useMemo(() => {
    const opts = paymentMethodSelectOptions(profileQ.data, profileQ.data?.payment_types);
    const map = new Map(opts.map((o) => [o.value, o.label]));
    return (code: string | null | undefined) => {
      const raw = (code ?? "").trim();
      if (!raw) return "—";
      return map.get(raw) ?? resolvePaymentMethodDisplayLabel(raw);
    };
  }, [profileQ.data]);

  const historyQ = useEntityHistory({
    tenantSlug,
    entityType: "payment",
    entityId: invalid ? null : paymentId,
    enabled: Boolean(tenantSlug) && hydrated && !invalid
  });

  const p = detailQ.data?.payment;
  const data = detailQ.data;
  const isVoided = Boolean(p?.deleted_at);
  const isPending = p?.workflow_status === "pending_confirmation" && !isVoided;
  const historyEvents = useMemo((): PaymentHistoryAuditEvent[] => {
    const items = historyQ.data?.items ?? [];
    return items
      .filter((it) => it.source === "audit")
      .map((it) => ({
        action: it.action,
        actor_name: (it.actor_name || it.actor_login || "").trim(),
        created_at: it.created_at,
        detail: it.detail
      }))
      .filter((e) => e.action.toLowerCase().includes("payment"));
  }, [historyQ.data?.items]);
  const versions = useMemo(
    () =>
      data ? buildPaymentHistoryVersions(data, methodLabel, { events: historyEvents }) : [],
    [data, methodLabel, historyEvents]
  );
  const audit = useMemo(() => paymentHistoryAuditMeta(versions), [versions]);

  const handlePrint = () => {
    setPrintOpen(false);
    window.print();
  };

  return (
    <PageShell className="pb-24">
      {!hydrated ? (
        <p className="text-sm text-muted-foreground">Сессия…</p>
      ) : !tenantSlug ? (
        <p className="text-sm text-destructive">
          <Link href="/login" className="underline">
            Войти
          </Link>
        </p>
      ) : invalid ? (
        <p className="text-sm text-destructive">Неверный идентификатор.</p>
      ) : detailQ.isLoading ? (
        <PaymentHistoryDetailSkeleton />
      ) : detailQ.isError || !p || !data ? (
        <div className="flex flex-col items-center justify-center rounded-xl bg-white px-6 py-24 text-center shadow-sm">
          <h2 className="text-[18px] font-semibold text-slate-800">Ошибка загрузки</h2>
          <p className="mt-1 max-w-sm text-[14px] text-slate-500">
            Не удалось загрузить данные платежа. Проверьте соединение.
          </p>
          <button
            type="button"
            className={cn(buttonVariants({ variant: "default", size: "sm" }), "mt-5")}
            onClick={() => void detailQ.refetch()}
          >
            Повторить запрос
          </button>
        </div>
      ) : (
        <>
          <PaymentHistoryPageHeader
            paymentId={p.id}
            paymentNumber={p.number}
            backHref="/payments"
          />

          <PaymentHistoryAuditSection
            createdBy={audit.createdBy}
            updatedBy={audit.updatedBy}
            lastChange={audit.lastChange}
          />

          {isVoided ? (
            <div className="mb-4 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm">
              <p className="font-medium text-amber-900 dark:text-amber-100">Платёж в архиве (отменён)</p>
              <p className="mt-1 text-muted-foreground">
                Дата отмены: {p.deleted_at ? formatPaymentHistoryDateTime(p.deleted_at) : "—"}
                {p.deleted_by_name ? ` · Кто: ${p.deleted_by_name}` : ""}
                {p.delete_reason_ref ? ` · Причина: ${p.delete_reason_ref}` : ""}
              </p>
            </div>
          ) : null}

          <PaymentHistoryVersionsTable versions={versions} />

          <div className="mt-6 space-y-2">
            <h2 className="text-sm font-semibold text-slate-700">Распределение по заказам</h2>
            <PaymentHistoryAllocationsSection data={data} />
          </div>

          <PaymentAllocateDialog
            open={allocateOpen}
            onOpenChange={setAllocateOpen}
            tenantSlug={tenantSlug}
            payment={{
              id: p.id,
              client_id: p.client_id,
              client_name: p.client_name,
              amount: p.amount
            }}
            onAllocated={invalidateDetail}
          />

          <PaymentHistoryApproveModal
            open={approveOpen}
            onClose={() => setApproveOpen(false)}
            onConfirm={() => confirmMut.mutate()}
            loading={confirmMut.isPending}
            payment={p}
          />

          <PaymentHistoryRejectModal
            open={rejectOpen}
            onClose={() => setRejectOpen(false)}
            onConfirm={(reason) => rejectMut.mutate(reason)}
            loading={rejectMut.isPending}
          />

          <PaymentHistoryPrintModal
            open={printOpen}
            onClose={() => setPrintOpen(false)}
            payment={p}
            onPrint={handlePrint}
          />

          <DeletePaymentModal
            open={deleteOpen}
            onClose={() => setDeleteOpen(false)}
            tenantSlug={tenantSlug}
            paymentId={paymentId}
            onConfirmed={() => {
              setDeleteOpen(false);
              invalidateDetail();
            }}
          />

          <RestorePaymentModal
            open={restoreOpen}
            onClose={() => setRestoreOpen(false)}
            tenantSlug={tenantSlug}
            paymentId={paymentId}
            onConfirmed={() => {
              setRestoreOpen(false);
              invalidateDetail();
            }}
          />

          <HistoryDrawer
            open={historyOpen}
            onOpenChange={setHistoryOpen}
            entityType="payment"
            entityId={paymentId}
            title={`История · оплата #${paymentId}`}
          />
        </>
      )}

      {p && data && !detailQ.isLoading && !detailQ.isError ? (
        <div className="fixed right-0 bottom-0 left-0 z-30 border-t border-slate-200 bg-white/95 px-4 py-3 shadow-[0_-2px_10px_rgba(15,52,56,0.07)] backdrop-blur md:left-[15.5rem]">
          <div className="mx-auto flex max-w-none flex-wrap items-center gap-2">
            <Link
              href="/payments"
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
                "inline-flex items-center gap-1.5"
              )}
            >
              <ArrowLeft className="h-4 w-4" />
              Назад
            </Link>

            <button
              type="button"
              className={cn(buttonVariants({ variant: "outline", size: "sm" }), "inline-flex items-center gap-1.5")}
              onClick={() => setHistoryOpen(true)}
            >
              <History className="h-4 w-4" />
              История
            </button>

            <button
              type="button"
              className={cn(buttonVariants({ variant: "outline", size: "sm" }), "inline-flex items-center gap-1.5")}
              onClick={() => setPrintOpen(true)}
            >
              <Printer className="h-4 w-4" />
              Печать
            </button>

            {!isVoided && canAllocate ? (
              <button
                type="button"
                className={cn(buttonVariants({ variant: "outline", size: "sm" }), "inline-flex items-center gap-1.5")}
                onClick={() => setAllocateOpen(true)}
              >
                <Split className="h-4 w-4" />
                Распределить
              </button>
            ) : null}

            {isPending && canApprove ? (
              <>
                <button
                  type="button"
                  className={cn(buttonVariants({ size: "sm" }), "inline-flex items-center gap-1.5")}
                  onClick={() => setApproveOpen(true)}
                  disabled={confirmMut.isPending}
                >
                  <Check className="h-4 w-4" />
                  Подтвердить
                </button>
                <button
                  type="button"
                  className={cn(
                    buttonVariants({ variant: "destructive", size: "sm" }),
                    "inline-flex items-center gap-1.5"
                  )}
                  onClick={() => setRejectOpen(true)}
                  disabled={rejectMut.isPending}
                >
                  <XCircle className="h-4 w-4" />
                  Отклонить
                </button>
              </>
            ) : null}

            {canDelete && !isVoided ? (
              <button
                type="button"
                className={cn(
                  buttonVariants({ variant: "destructive", size: "sm" }),
                  "inline-flex items-center gap-1.5"
                )}
                onClick={() => setDeleteOpen(true)}
              >
                <Trash2 className="h-4 w-4" />
                В архив
              </button>
            ) : null}

            {canDelete && isVoided ? (
              <button
                type="button"
                className={cn(
                  buttonVariants({ size: "sm" }),
                  "inline-flex items-center gap-1.5 bg-[var(--salec-color-action-primary)] hover:bg-[var(--salec-color-action-primary-hover)]"
                )}
                onClick={() => setRestoreOpen(true)}
              >
                Восстановить
              </button>
            ) : null}

            <Link
              href={`/clients/${p.client_id}`}
              className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "ml-auto text-[var(--salec-color-status-success)]")}
            >
              Клиент · {formatPaymentMoney(p.amount)}
            </Link>
          </div>
        </div>
      ) : null}
    </PageShell>
  );
}
