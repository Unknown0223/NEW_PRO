"use client";

import { PageHeader } from "@/components/dashboard/page-header";
import type { BalanceDetailCustomer } from "@/lib/client-balance-detail/types";

type Props = {
  customer: BalanceDetailCustomer;
  embedded?: boolean;
  /** Показать карточку «Общий» */
  showGeneralBlock?: boolean;
  onToggleGeneralBlock?: (v: boolean) => void;
};

export function BalanceDetailCustomerHeader({
  customer,
  embedded,
  showGeneralBlock,
  onToggleGeneralBlock
}: Props) {
  if (embedded) return null;

  return (
    <PageHeader
      headingId="client-balance-detail-title"
      className="border-0 pb-0"
      title={customer.name}
      description={
        <>
          <span className="mr-4">Тел: {customer.phone || "—"}</span>
          <span>Территория: {customer.territory}</span>
        </>
      }
      actions={
        <label className="flex cursor-pointer select-none items-center gap-2 text-[13px] text-[var(--salec-color-text-secondary)]">
          <input
            type="checkbox"
            checked={Boolean(showGeneralBlock)}
            onChange={(e) => onToggleGeneralBlock?.(e.target.checked)}
            className="h-4 w-4 rounded border-border accent-[var(--salec-color-action-primary)]"
          />
          Показать общий блок
        </label>
      }
    />
  );
}
