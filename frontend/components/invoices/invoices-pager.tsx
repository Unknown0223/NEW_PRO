"use client";

import { Button } from "@/components/ui/button";
import { INVOICE_PAGE_SIZES, invoicePageCount } from "@/lib/invoices-list";

/** «Накладные» ro‘yxatlari uchun haqiqiy sahifalash (limit tanlash + oldingi/keyingi). */
export function InvoicesPager({
  page,
  limit,
  total,
  onPageChange,
  onLimitChange
}: {
  page: number;
  limit: number;
  total: number;
  onPageChange: (page: number) => void;
  onLimitChange: (limit: number) => void;
}) {
  const pages = invoicePageCount(total, limit);
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t px-3 py-2 text-xs text-muted-foreground">
      <label className="flex items-center gap-2">
        На странице
        <select
          value={limit}
          onChange={(e) => onLimitChange(Number(e.target.value))}
          className="h-8 rounded-md border border-input bg-background px-2 text-xs"
        >
          {INVOICE_PAGE_SIZES.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>
      <div className="flex items-center gap-2">
        <Button
          size="sm"
          variant="outline"
          className="h-8 text-xs"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          Назад
        </Button>
        <span className="tabular-nums">
          {page} / {pages}
        </span>
        <Button
          size="sm"
          variant="outline"
          className="h-8 text-xs"
          disabled={page >= pages}
          onClick={() => onPageChange(page + 1)}
        >
          Вперёд
        </Button>
      </div>
    </div>
  );
}
