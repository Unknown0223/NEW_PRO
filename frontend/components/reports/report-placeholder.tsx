"use client";

import Link from "next/link";
import { PageHeader } from "@/components/dashboard/page-header";
import { StatusBadge } from "@/components/design-system";
import { REPORT_STUB_FALLBACK_REASON } from "@/lib/report-menu-stubs";

export function ReportPlaceholder({ title, reason }: { title: string; reason?: string }) {
  const text = reason?.trim() ? reason : REPORT_STUB_FALLBACK_REASON;
  return (
    <div className="space-y-4" data-slot="report-stub">
      <PageHeader
        title={title}
        description={text}
        meta={<StatusBadge tone="warning">Скоро</StatusBadge>}
        actions={
          <Link
            href="/reports"
            className="salec-action-text text-sm font-medium underline-offset-4 hover:underline"
          >
            К списку отчётов
          </Link>
        }
      />
      <p className="rounded-lg border border-dashed border-border bg-muted/20 px-4 py-6 text-sm text-muted-foreground">
        Этот раздел ещё не подключён к рабочему домену. Пункт меню может быть скрыт или открываться
        только как заглушка — права доступа при этом не меняются.
      </p>
    </div>
  );
}
