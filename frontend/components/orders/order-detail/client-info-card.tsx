"use client";

import type { OrderDetailRow } from "@/components/orders/order-detail-view";
import { cityStoredCodeToDisplayLabel } from "@/lib/city-territory-hint";
import { formatNumberGrouped } from "@/lib/format-numbers";
import { cn } from "@/lib/utils";
import { CreditCard, ExternalLink, Phone, Store, User, Wallet } from "lucide-react";
import Link from "next/link";
import { CopyableText } from "./copyable-text";
import { OrderDetailCard } from "./info-row";

function parseDec(s: string | null | undefined): number {
  if (s == null || s === "") return 0;
  const n = Number.parseFloat(String(s).replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

function moneyDisplay(value: string | null | undefined, suffix = " сум"): string {
  if (value == null || value === "") return "—";
  const n = parseDec(value);
  const formatted = formatNumberGrouped(Math.abs(n), { maxFractionDigits: 0 });
  return `${n < 0 ? "-" : ""}${formatted}${suffix}`;
}

export function ClientInfoCard({ data }: { data: OrderDetailRow }) {
  const clientHref = `/clients/${data.client_id}`;
  const balance = parseDec(data.balance);
  const territory = [data.region, data.city, data.zone]
    .map((x) => (x?.trim() ? cityStoredCodeToDisplayLabel(x) : ""))
    .filter(Boolean)
    .join(" · ");
  const clientCode = data.client_code?.trim() || null;
  const contact = data.client_responsible_person?.trim() || "—";
  const category = data.client_category?.trim() || "—";

  return (
    <OrderDetailCard
      title="Информация о клиенте"
      className="min-w-0"
      action={
        <Link
          href={clientHref}
          className="inline-flex items-center gap-1 text-xs font-medium text-[var(--salec-color-action-primary)] transition-colors hover:text-[var(--salec-color-status-success)]"
        >
          Профиль
          <ExternalLink className="size-3.5" aria-hidden />
        </Link>
      }
    >
      <div className="flex gap-3 rounded-lg bg-muted/30 p-2.5 ring-1 ring-border/50">
        <div className="flex size-14 shrink-0 items-center justify-center rounded-lg border border-border bg-card">
          <User className="size-6 text-muted-foreground/70" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-semibold text-foreground">{data.client_name}</h3>
          {data.client_legal_name?.trim() ? (
            <p className="mt-0.5 truncate text-xs text-muted-foreground">{data.client_legal_name}</p>
          ) : null}
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            {clientCode ? <CopyableText text={clientCode} accent="teal" mono /> : null}
            <CopyableText
              text={String(data.client_id)}
              className="text-xs text-muted-foreground"
              mono
            >
              ID: {data.client_id}
            </CopyableText>
          </div>
        </div>
      </div>

      <div className="mt-2 divide-y divide-border/50">
        <div className="flex items-center justify-between gap-3 py-2">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Phone className="size-3.5 text-[var(--salec-color-action-primary)] dark:text-[var(--salec-color-action-primary)]" aria-hidden />
            <span>Контактное лицо</span>
          </div>
          <span className="text-sm font-medium text-foreground">{contact}</span>
        </div>
        <div className="flex items-center justify-between gap-3 py-2">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Store className="size-3.5 text-[var(--salec-color-action-primary)] dark:text-[var(--salec-color-action-primary)]" aria-hidden />
            <span>Территория</span>
          </div>
          <span className="rounded-full border border-border bg-card px-2 py-0.5 text-xs font-semibold">
            {territory || "—"}
          </span>
        </div>
        <div className="flex items-center justify-between gap-3 py-2">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <User className="size-3.5 text-[var(--salec-color-action-primary)] dark:text-[var(--salec-color-action-primary)]" aria-hidden />
            <span>Категория</span>
          </div>
          <span className="rounded-full border border-border bg-card px-2 py-0.5 text-xs font-semibold">
            {category}
          </span>
        </div>
        <div className="flex items-center justify-between gap-3 py-2">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Wallet className="size-3.5 text-[var(--salec-color-action-primary)] dark:text-[var(--salec-color-action-primary)]" aria-hidden />
            <span>Долг по заказу</span>
          </div>
          <span className="text-sm font-semibold tabular-nums text-sky-700 dark:text-sky-400">
            {moneyDisplay(data.debt)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-3 py-2">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <CreditCard className="size-3.5 text-[var(--salec-color-action-primary)] dark:text-[var(--salec-color-action-primary)]" aria-hidden />
            <span>Баланс</span>
          </div>
          <span
            className={cn(
              "text-sm font-semibold tabular-nums",
              balance < 0 && "text-red-600 dark:text-red-400",
              balance > 0 && "text-green-600 dark:text-green-400",
              balance === 0 && "text-foreground"
            )}
          >
            {moneyDisplay(data.balance)}
          </span>
        </div>
      </div>
    </OrderDetailCard>
  );
}
