"use client";

import type { OrderDetailRow } from "@/components/orders/order-detail-view";
import { OrderStatusDropdown } from "@/components/orders/orders-list/order-status-dropdown";
import { formatNumberGrouped } from "@/lib/format-numbers";
import { CheckCircle, DollarSign, Hash, Package, Scale } from "lucide-react";

/** O‘ng ustun: status + 4 metriка — namuna kartochkasi. */
export function OrderSummaryPanel({
  data,
  tenantSlug,
  effectiveRole,
  statusPending,
  statusError,
  onStatusChange,
  volumeM3,
  weightKg,
  quantity,
  bonusQty,
  totalSum
}: {
  data: OrderDetailRow;
  tenantSlug: string;
  effectiveRole: string | null | undefined;
  statusPending: boolean;
  statusError?: string;
  onStatusChange: (id: number, status: string) => void;
  volumeM3: number;
  weightKg: number;
  quantity: string;
  bonusQty?: string;
  totalSum: string;
}) {
  const bonusN = Number.parseFloat(String(bonusQty ?? "0").replace(",", ".")) || 0;
  const qtyLabel =
    bonusN > 0
      ? `${formatNumberGrouped(quantity, { maxFractionDigits: 0 })} + ${formatNumberGrouped(String(bonusN), { maxFractionDigits: 0 })} бон.`
      : formatNumberGrouped(quantity, { maxFractionDigits: 0 });
  const tiles = [
    {
      icon: Package,
      iconBg: "bg-green-500",
      value: volumeM3 > 0 ? formatNumberGrouped(String(volumeM3), { maxFractionDigits: 2 }) : "0",
      unit: "м³",
      label: "Общий объем"
    },
    {
      icon: Scale,
      iconBg: "bg-red-500",
      value: weightKg > 0 ? formatNumberGrouped(String(weightKg), { maxFractionDigits: 1 }) : "—",
      unit: "кг",
      label: "Общий вес"
    },
    {
      icon: Hash,
      iconBg: "bg-orange-500",
      value: qtyLabel,
      unit: "шт",
      label: "Общий количество"
    },
    {
      icon: DollarSign,
      iconBg: "bg-slate-500",
      value: formatNumberGrouped(totalSum, { maxFractionDigits: 0 }),
      unit: "сум",
      label: "Общая сумма"
    }
  ];

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 px-3 py-2.5">
        <div className="flex items-center gap-2">
          <CheckCircle className="size-4 text-muted-foreground" aria-hidden />
          <span className="text-sm font-semibold text-foreground">Заказ</span>
        </div>
        <OrderStatusDropdown
          tenantSlug={tenantSlug}
          order={data}
          effectiveRole={effectiveRole}
          isPending={statusPending}
          statusError={statusError}
          onStatusChange={onStatusChange}
        />
      </div>
      {statusError ? (
        <p className="px-3 pt-2 text-xs text-destructive" role="alert">
          {statusError}
        </p>
      ) : null}
      <div className="grid grid-cols-2 gap-2 p-2.5 sm:gap-2.5 sm:p-3">
        {tiles.map((item) => (
          <div
            key={item.label}
            className="flex min-w-0 flex-col items-center justify-center rounded-lg border border-border/80 bg-muted/20 px-1.5 py-2.5"
          >
            <div
              className={`mb-1.5 flex size-8 items-center justify-center rounded-lg ${item.iconBg}`}
            >
              <item.icon className="size-4 text-white" aria-hidden />
            </div>
            <p className="max-w-full truncate text-center text-sm font-bold tabular-nums text-foreground">
              {item.value}
              <span className="ml-0.5 text-[10px] font-normal text-muted-foreground">{item.unit}</span>
            </p>
            <p className="mt-0.5 text-center text-[10px] leading-tight text-muted-foreground">
              {item.label}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
