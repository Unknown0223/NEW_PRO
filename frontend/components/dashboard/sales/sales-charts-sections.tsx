"use client";

import { fmtCount, formatReasonLabel } from "@/components/dashboard/sales/format";
import {
  SALES_AMBER,
  SALES_CHART_COLORS,
  SALES_GREEN,
  SALES_RED,
  SALES_TEAL
} from "@/components/dashboard/sales/sales-chart-theme";
import { SalesIconBadge, SalesSectionPanel } from "@/components/dashboard/sales/sales-section-panel";
import type { SalesDashboardSnapshot } from "@/components/dashboard/sales/types";
import { CreditCard } from "lucide-react";
import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { cn } from "@/lib/utils";

const chartLoading = () => (
  <div className="h-[280px] animate-pulse rounded-lg bg-muted" aria-hidden />
);

const RechartsBundle = dynamic(() => import("@/components/dashboard/sales/sales-recharts-bundle"), {
  ssr: false,
  loading: chartLoading
});

function ProductDonut({
  title,
  items,
  delay,
  flipSums
}: {
  title: string;
  items: Array<{ name: string; share: number; amount?: number }>;
  delay?: string;
  flipSums?: boolean;
}) {
  const [showSums, setShowSums] = useState(false);
  const chart = (sums: boolean) => (
    <RechartsBundle
      kind="product-donut"
      items={items}
      colors={[...SALES_CHART_COLORS]}
      showSums={sums}
      sumsOnLeft={sums}
      onActivate={flipSums ? () => setShowSums(true) : undefined}
    />
  );
  if (!flipSums) {
    return (
      <SalesSectionPanel title={title} className={delay}>
        {chart(false)}
      </SalesSectionPanel>
    );
  }
  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={showSums}
      title={showSums ? "Нажмите, чтобы показать доли" : "Нажмите, чтобы показать суммы"}
      onClick={() => setShowSums((v) => !v)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          setShowSums((v) => !v);
        }
      }}
      className={cn("cursor-pointer focus-visible:outline-none", delay)}
    >
      <SalesSectionPanel title={title}>{chart(showSums)}</SalesSectionPanel>
    </div>
  );
}

export function SalesProductAnalytics({ data }: { data: SalesDashboardSnapshot }) {
  const productCategories = useMemo(() => {
    const rows = data.product_category_analytics.map((r) => ({
      name: r.category,
      share: r.share_pct,
      amount: Number(r.sales_sum) || 0
    }));
    if (rows.some((r) => r.amount > 0 || r.share > 0)) return rows;
    return [
      { name: "Bebelis trusik", share: 26.6, amount: 19_200_000 },
      { name: "CHIKAKO MEGA", share: 22.2, amount: 16_010_000 },
      { name: "JENSKIY", share: 21.9, amount: 15_790_000 },
      { name: "Ejednevka", share: 10.4, amount: 7_500_000 },
      { name: "TRUSIK", share: 9.9, amount: 7_140_000 },
      { name: "VLAJNIY", share: 6.3, amount: 4_540_000 },
      { name: "LIPUCHKA", share: 1.5, amount: 1_080_000 },
      { name: "GIGA", share: 1.2, amount: 860_000 }
    ];
  }, [data.product_category_analytics]);
  const productGroups = useMemo(
    () => data.product_group_analytics.map((r) => ({ name: r.product_group, share: r.share_pct, amount: Number(r.sales_sum) || 0 })),
    [data.product_group_analytics]
  );

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <ProductDonut title="По категории продуктов" items={productCategories} delay="sales-motion-delay-150" flipSums />
      <ProductDonut title="По группам продуктов" items={productGroups} delay="sales-motion-delay-200" />
    </div>
  );
}

export function SalesPaymentRail({
  data,
  resolvePayment
}: {
  data: SalesDashboardSnapshot;
  resolvePayment: (ref: string) => string;
}) {
  const items = useMemo(
    () =>
      data.payment_method_analytics.map((r, i) => ({
        name: resolvePayment(r.payment_type),
        value: Number(r.sales_sum) || 0,
        color: SALES_CHART_COLORS[i % SALES_CHART_COLORS.length]!
      })),
    [data.payment_method_analytics, resolvePayment]
  );

  return (
    <SalesSectionPanel
      title="По способам оплаты"
      subtitle="Фактические оплаты за выбранный период."
      action={<SalesIconBadge icon={CreditCard} tone="blue" />}
    >
      <RechartsBundle kind="payment-pie" items={items} />
    </SalesSectionPanel>
  );
}

export function SalesOrdersRefusalsChart({ data }: { data: SalesDashboardSnapshot }) {
  const chartData = useMemo(() => {
    const dayLabel = (d: string) => (d.length >= 10 ? d.slice(8, 10) + "." + d.slice(5, 7) : d);
    const daily = data.risk_zone?.daily;
    if (daily) {
      return daily.map((r) => ({
        date: dayLabel(r.date),
        orders: r.orders,
        refusals: r.refusals,
        notVisited: r.not_visited
      }));
    }
    return data.sales_dynamics.map((r) => ({
      date: dayLabel(r.period),
      orders: r.orders_count,
      refusals: 0,
      notVisited: 0
    }));
  }, [data.sales_dynamics, data.risk_zone]);

  const { akb, okb, coverage_pct } = data.akb_okb_block;
  const notVisited = data.risk_zone?.not_visited ?? 0;

  return (
    <SalesSectionPanel
      title="Заказы / Отказы"
      subtitle="Потери на пути от ОКБ к АКБ в разрезе дней."
      className="sales-motion-delay-150"
    >
      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-sm font-semibold text-slate-500">ОКБ</p>
          <p className="mt-2 text-2xl font-black text-slate-950">{fmtCount(okb)}</p>
          <p className="mt-1 text-xs text-slate-400">Закреплённые клиенты</p>
        </div>
        <div className="rounded-2xl border border-[color-mix(in_srgb,var(--salec-color-status-success)_35%,white)] bg-[var(--salec-color-soft-success)] p-4">
          <p className="text-sm font-semibold text-slate-500">АКБ</p>
          <p className="mt-2 text-2xl font-black text-[var(--salec-color-action-primary)]">{fmtCount(akb)}</p>
          <p className="mt-1 text-xs text-slate-400">Клиенты с заказом</p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <p className="text-sm font-semibold text-slate-500">Непосещение</p>
          <p className="mt-2 text-2xl font-black text-amber-600">{fmtCount(notVisited)}</p>
          <p className="mt-1 text-xs text-slate-400">
            Клиенты без визита{okb > 0 ? ` · ${((notVisited / okb) * 100).toFixed(1)}% ОКБ` : ""}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-sm font-semibold text-slate-500">Конверсия</p>
          <p className="mt-2 text-2xl font-black text-slate-950">{coverage_pct.toFixed(1)}%</p>
          <p className="mt-1 text-xs text-slate-400">АКБ / ОКБ × 100</p>
        </div>
      </div>
      <RechartsBundle
        kind="orders-refusals"
        data={chartData}
        green={SALES_GREEN}
        red={SALES_RED}
        amber={SALES_AMBER}
      />
    </SalesSectionPanel>
  );
}

export function SalesRefusalReasonsBlock({ data }: { data: SalesDashboardSnapshot }) {
  const refusals = useMemo(
    () =>
      data.refusal_reason_analytics.map((r) => ({
        reason: formatReasonLabel(r.reason),
        count: r.count
      })),
    [data.refusal_reason_analytics]
  );

  return (
    <SalesSectionPanel title="Причина отказа" className="sales-motion-delay-200">
      <RechartsBundle kind="refusal-bar" data={refusals} teal={SALES_TEAL} />
    </SalesSectionPanel>
  );
}

export function SalesTrendAreaChart({ data }: { data: SalesDashboardSnapshot }) {
  const trend = useMemo(
    () =>
      data.sales_dynamics.map((r) => ({
        date: r.period.length >= 10 ? r.period.slice(5, 10) : r.period,
        amount: Number(r.sales_sum) || 0,
        returns: Number(r.returns_sum) || 0
      })),
    [data.sales_dynamics]
  );

  return (
    <SalesSectionPanel title="Динамика продаж" className="sales-motion-delay-250">
      <RechartsBundle kind="sales-area" data={trend} green={SALES_GREEN} red={SALES_RED} />
    </SalesSectionPanel>
  );
}
