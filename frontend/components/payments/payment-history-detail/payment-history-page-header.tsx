"use client";

import { buttonVariants } from "@/components/ui/button-variants";
import { PageHeader } from "@/components/dashboard/page-header";
import { cn } from "@/lib/utils";
import { ArrowLeft, FileDown } from "lucide-react";
import Link from "next/link";

export function PaymentHistoryPageHeader({
  paymentId,
  paymentNumber,
  backHref
}: {
  paymentId: number;
  paymentNumber?: string | null;
  backHref: string;
}) {
  const idLabel = paymentNumber?.trim() || String(paymentId);

  return (
    <PageHeader
      className="mb-5 border-border/70"
      headingId="payment-history-title"
      title="История оплаты клиентов"
      meta={
        <span className="salec-action-text text-base font-bold">ИД оплаты ({idLabel})</span>
      }
      actions={
        <>
          <Link
            href={backHref}
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "h-9 gap-2 border-border bg-card px-3 shadow-sm"
            )}
          >
            <ArrowLeft size={15} aria-hidden />
            Назад
          </Link>
          <button
            type="button"
            disabled
            title="Скоро"
            className="inline-flex items-center gap-2 rounded-md border border-border bg-card px-3 py-1.5 text-sm font-medium text-muted-foreground shadow-sm"
          >
            <FileDown size={15} aria-hidden />
            Экспорт в PDF
          </button>
        </>
      }
    />
  );
}
