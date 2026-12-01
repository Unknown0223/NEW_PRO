"use client";

import { formatNumberGrouped } from "@/lib/format-numbers";
import { DollarSign, Hash, Package, Scale } from "lucide-react";

export function OrderSummaryTiles({
  volumeM3,
  weightKg,
  quantity,
  totalSum
}: {
  volumeM3: number;
  weightKg: number;
  quantity: string;
  totalSum: string;
}) {
  const items = [
    {
      icon: Package,
      iconBg: "bg-green-500",
      value: volumeM3 > 0 ? formatNumberGrouped(String(volumeM3), { maxFractionDigits: 4 }) : "0",
      unit: "м³",
      label: "Общий объем"
    },
    {
      icon: Scale,
      iconBg: "bg-red-500",
      value: weightKg > 0 ? formatNumberGrouped(String(weightKg), { maxFractionDigits: 2 }) : "—",
      unit: "кг",
      label: "Общий вес"
    },
    {
      icon: Hash,
      iconBg: "bg-orange-500",
      value: formatNumberGrouped(quantity, { maxFractionDigits: 3 }),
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
    <div className="grid grid-cols-2 gap-2.5">
      {items.map((item) => (
        <div
          key={item.label}
          className="flex flex-col items-center justify-center rounded-xl border border-border bg-card px-2 py-3"
        >
          <div
            className={`mb-2 flex size-9 items-center justify-center rounded-lg ${item.iconBg}`}
          >
            <item.icon className="size-4 text-white" aria-hidden />
          </div>
          <div className="text-center">
            <p className="text-base font-bold tabular-nums text-foreground">
              {item.value}
              <span className="ml-1 text-xs font-normal text-muted-foreground">{item.unit}</span>
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">{item.label}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
