"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  Info,
  Save,
  Settings2,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Undo2,
  X
} from "lucide-react";
import Link from "next/link";
import { previousPeriod } from "@salec/plans-proposal";
import { useProposal, type WorkspaceTab } from "@taklifiy/hooks/use-proposal";
import { ContextBar } from "@taklifiy/components/context-bar";
import { SummaryCards } from "@taklifiy/components/summary-cards";
import { KpiColumns } from "@taklifiy/components/kpi-columns";
import { BulkBar } from "@taklifiy/components/bulk-bar";
import { BlocksView } from "@taklifiy/components/blocks-view";
import { RowDrawer, type InspectState } from "@taklifiy/components/row-drawer";
import { SettingsModal } from "@taklifiy/components/settings-modal";
import { OutcomePanel } from "@taklifiy/components/outcome-panel";
import { DraftsPanel } from "@taklifiy/components/drafts-panel";
import { Badge, Button, cx } from "@taklifiy/components/ui";
import { PageHeader } from "@/components/dashboard/page-header";
import { cn } from "@/lib/utils";
import "./taklifiy-reja.css";

export const TAKLIFIY_TABS: Array<{
  id: WorkspaceTab;
  href: string;
  label: string;
  Icon: typeof Sparkles;
}> = [
  { id: "calculator", href: "/plans/taklifiy-reja", label: "Расчёт", Icon: Sparkles },
  {
    id: "outcomes",
    href: "/plans/taklifiy-reja/natijalar",
    label: "Анализ обоснования",
    Icon: TrendingUp
  },
  { id: "drafts", href: "/plans/taklifiy-reja/draft", label: "Общий черновик", Icon: Save }
];

const TITLES: Record<WorkspaceTab, { title: string; subtitle: string }> = {
  calculator: {
    title: "Предлагаемый план",
    subtitle:
      "Филиал → блоки супервайзеров. В столбце KPI — чистый факт / старый план (товары этого KPI)."
  },
  outcomes: {
    title: "Анализ обоснования",
    subtitle: "Закрытый месяц: какой метод предложения ближе к факту."
  },
  drafts: {
    title: "Общий черновик",
    subtitle: "Одна таблица и аудит для периода + направления."
  }
};

type Props = { tab: WorkspaceTab };

export function TaklifiyRejaShell({ tab }: Props) {
  const router = useRouter();
  const c = useProposal();
  const { setTab } = c;
  const [inspect, setInspect] = useState<InspectState>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const meta = TITLES[tab];
  const sourceStatus = c.liveMeta?.sourceMeta.status;
  const partial = sourceStatus === "provisional";
  const sourceFuture = false;

  useEffect(() => {
    setTab(tab);
  }, [tab, setTab]);

  const go = (next: WorkspaceTab) => {
    const href = TAKLIFIY_TABS.find((t) => t.id === next)?.href ?? "/plans/taklifiy-reja";
    setTab(next);
    router.push(href);
  };

  return (
    <div className="taklifiy-root space-y-3">
      <div className="space-y-3 rounded-lg border border-slate-200 bg-white px-5 py-3 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <PageHeader
              headingId="plans-taklifiy-reja-title"
              className="border-0 pb-0"
              title={
                <span className="inline-flex min-w-0 flex-wrap items-center gap-2">
                  <span className="min-w-0">{meta.title}</span>
                  <Badge tone={c.liveMeta ? "green" : "amber"}>{c.liveMeta ? "Онлайн" : "…"}</Badge>
                  {c.saving ? <Badge tone="neutral">Сохранение…</Badge> : null}
                </span>
              }
              description={meta.subtitle}
              meta={c.error ? <p className="text-[11px] text-red-600">{c.error}</p> : null}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {tab === "calculator" && (
              <>
                <Button variant="ghost" disabled={!c.history.length} onClick={c.undo}>
                  <Undo2 size={13} /> Отменить
                </Button>
                <Button onClick={() => setSettingsOpen(true)}>
                  <Settings2 size={13} /> Настройки
                </Button>
                <Button onClick={c.exportCsv}>
                  <Download size={13} /> Скачать CSV
                </Button>
                <Button variant="primary" onClick={() => go("drafts")}>
                  <Save size={13} /> Общий черновик
                </Button>
              </>
            )}
            <Link
              href="/plans/setup"
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 transition hover:border-[color-mix(in_srgb,var(--salec-color-status-success)_45%,white)] hover:bg-[var(--salec-color-soft-success)] hover:text-[var(--salec-color-soft-on-success)]"
            >
              Установка планов
            </Link>
          </div>
        </div>

        <div
          className="flex gap-1 overflow-x-auto border-b border-slate-200"
          role="tablist"
          aria-label="Разделы предлагаемого плана"
        >
          {TAKLIFIY_TABS.map(({ id, href, label, Icon }) => (
            <Link
              key={id}
              href={href}
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={cn(
                "relative flex shrink-0 items-center gap-1.5 px-3 py-2 text-[12px] font-medium transition",
                tab === id
                  ? "text-[var(--salec-color-soft-on-success)] after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-full after:bg-[var(--salec-color-action-primary)]"
                  : "text-slate-500 hover:text-[var(--salec-color-status-success)]"
              )}
            >
              <Icon size={13} />
              {label}
              {id === "drafts" && c.sharedDrafts.length > 0 && (
                <span className="rounded bg-[var(--salec-color-soft-success)] px-1 text-[9px] text-[var(--salec-color-status-success)]">
                  {c.sharedDrafts.length}
                </span>
              )}
            </Link>
          ))}
        </div>
      </div>

      {tab === "calculator" && (
        <div className="space-y-3">
          <ContextBar c={c} />
          {partial && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5">
              <AlertTriangle size={14} className="shrink-0 text-amber-600" />
              <p className="flex-1 text-[11px] leading-4 text-amber-900">
                {sourceFuture ? (
                  <>
                    <strong>Исходный месяц ещё не наступил.</strong> Выберите предыдущий закрытый
                    месяц.
                  </>
                ) : (
                  <>
                    <strong>Исходный месяц неполный.</strong> Выберите закрытый месяц или
                    включите прогноз в настройках.
                    {c.liveMeta
                      ? ` ${c.liveMeta.sourceMeta.observedDays}/${c.liveMeta.sourceMeta.daysInMonth} дн.`
                      : null}
                  </>
                )}
              </p>
              <button
                type="button"
                onClick={() => c.setSource(previousPeriod(c.context.target))}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-900 hover:text-amber-950"
              >
                Закрытый месяц <ArrowRight size={11} />
              </button>
            </div>
          )}
          {c.loading ? (
            <p className="px-1 text-[11px] text-slate-500">Загрузка контекста…</p>
          ) : c.liveMeta && c.liveMeta.directions.length === 0 ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-3 text-[11px] text-amber-900">
              Нет активного направления торговли. Сначала создайте направление в справочнике, затем
              вернитесь на эту страницу.
            </div>
          ) : c.allKpiIds.length === 0 ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-3 text-[11px] text-amber-900">
              Для направления нет KPI-групп. Настройте KPI и агентов в «Установка планов», затем
              обновите страницу.
            </div>
          ) : (
            <>
              <SummaryCards c={c} />
              <div className="card flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <KpiColumns c={c} />
                <span className="text-[10px] text-slate-400">
                  Филиалы свёрнуты по умолчанию · открытие одного блока закрывает предыдущий
                </span>
              </div>
              <BulkBar c={c} onClear={c.clearSelection} />
              <BlocksView c={c} onInspect={(key, kpiGroupId) => setInspect({ key, kpiGroupId })} />
            </>
          )}
          <p className="flex flex-wrap items-center gap-2 px-1 text-[10px] text-slate-400">
            <ShieldCheck size={12} /> Онлайн · запись только в черновик целей · UZS
          </p>
        </div>
      )}
      {tab === "outcomes" && <OutcomePanel c={c} />}
      {tab === "drafts" && <DraftsPanel c={c} />}

      <RowDrawer c={c} state={inspect} onClose={() => setInspect(null)} />
      <SettingsModal c={c} open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      {c.toast && (
        <div
          role="status"
          className={cx(
            "fixed right-5 bottom-5 z-50 flex max-w-[420px] items-start gap-2.5 rounded-lg border bg-white p-4 shadow-lg",
            c.toast.tone === "error" ? "border-red-200" : "border-slate-200"
          )}
        >
          {c.toast.tone === "error" ? (
            <AlertTriangle size={17} className="mt-0.5 shrink-0 text-red-500" />
          ) : c.toast.tone === "info" ? (
            <Info size={17} className="mt-0.5 shrink-0 text-sky-500" />
          ) : (
            <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-[var(--salec-color-action-primary)]" />
          )}
          <p className="text-xs leading-5 text-slate-600">{c.toast.message}</p>
          <button
            type="button"
            className="icon-btn -mt-1 -mr-1 shrink-0"
            onClick={() => c.setToast(null)}
            aria-label="Закрыть сообщение"
          >
            <X size={13} />
          </button>
        </div>
      )}
    </div>
  );
}
