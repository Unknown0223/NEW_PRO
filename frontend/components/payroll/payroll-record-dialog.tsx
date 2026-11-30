"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Save } from "lucide-react";
import { GroupedNumberInput } from "@/components/ui/grouped-number-input";
import { useTenant } from "@/lib/api-client";
import { usePermissions } from "@/lib/use-permissions";
import { ADVANCE_STATUS, fmtDateTime, money, payrollApi, payrollWarnText, RECORD_STATUS, roleLabel } from "@/lib/payroll/payroll-api";
import {
  canEditManualAmount,
  isKpiBoardFocus,
  isKpiFocusLine,
  isManualYellowCell,
  shouldShowKpiCardsPanel,
  type BonusLink,
  type PayrollRecordFocus
} from "@/lib/payroll/payroll-record-dialog.logic";
import { cn } from "@/lib/utils";
import { StatusBadge, parseAmount, useNotice } from "@/components/payroll/payroll-ui";
import type { PayrollItem } from "@/components/payroll/payroll-items-workspace";
import { PayrollModal, PayrollModalNote, PayrollModalSection } from "@/components/payroll/kit/payroll-kit-modal";
import type { Explain } from "@/lib/payroll/payroll-scheme-types";
import { PayrollRecordFocusPanel } from "@/components/payroll/payroll-record-focus-panel";
import { PAYROLL_INPUT, PayrollIconAction } from "@/components/payroll/kit/payroll-kit-table";

const YELLOW = "bg-amber-50 dark:bg-amber-950/30";

function Stat({ label, value, onClick }: { label: string; value: string; onClick?: () => void }) {
  return (
    <button
      type="button"
      disabled={!onClick}
      onClick={onClick}
      className={cn(
        "min-w-[150px] flex-1 rounded-xl border border-[var(--pr-field)] bg-card px-4 py-3 text-left shadow-sm",
        onClick && "cursor-pointer transition hover:border-[var(--pr-brand-600)] hover:shadow"
      )}
    >
      <p className="text-[10.5px] font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-[14px] font-bold tabular-nums text-foreground">{value}</p>
    </button>
  );
}

type Line = {
  item_id: number;
  item_name: string;
  item_type: string;
  amount: number;
  source: string;
  corr_key: string;
  formula_snapshot: string | null;
  is_manual_override: boolean;
  note: string | null;
  explain?: Explain | null;
};

type Detail = {
  id: number;
  user: { id: number; fio: string; code: string | null; role: string };
  year: number;
  month: number;
  status: string;
  trade_direction?: string | null;
  base_salary: number;
  gross: number;
  balance: number;
  paid_total: number;
  advances_total: number;
  lines: Line[];
  bonus_links?: BonusLink[];
  kpi_groups?: Array<{ id: number; name: string }>;
  calc_snapshot: {
    base?: { base_full?: number; item_parts?: Record<string, number> };
    base_explain?: Explain | null;
    attendance?: { plan_days?: number; worked?: number; vacation?: number; sick?: number; trip?: number; absent?: number; half?: number };
    kpi?: {
      fact_total?: { cost?: number };
      plan_total?: { cost?: number };
      returned_sum?: number;
      fact_by_group?: Record<string, { cost?: number }>;
      plan_by_group?: Record<string, { cost?: number }>;
    };
    warnings?: string[];
  };
  calc_error: string | null;
  rejected_reason?: string | null;
  calculated_at: string | null;
  payouts: Array<{ id: number; kind: string; amount: number; currency: string; amount_uzs: number; paid_at: string; status: string }>;
  advances: Array<{ id: number; amount: number; status: string; created_at: string }>;
};

type Props = {
  recordId: number | null;
  focusItemId?: PayrollRecordFocus;
  items: PayrollItem[];
  onClose: () => void;
};

export function PayrollRecordDialog({ recordId, focusItemId = null, items, onClose }: Props) {
  const tenant = useTenant();
  const api = payrollApi(tenant);
  const qc = useQueryClient();
  const perms = usePermissions();
  const canEdit = perms.isAdmin || perms.has("staff.zarplaty.update");
  const notice = useNotice();
  const [edit, setEdit] = useState<Record<number, string>>({});
  const [focus, setFocus] = useState<PayrollRecordFocus>(focusItemId);

  useEffect(() => {
    setFocus(focusItemId);
    setEdit({});
  }, [recordId, focusItemId]);

  const q = useQuery({
    queryKey: ["payroll-record", tenant, recordId],
    enabled: Boolean(tenant && recordId),
    queryFn: () => api.get<Detail>(`/records/${recordId}`)
  });
  const d = q.data;
  const editable = canEdit && d != null && (d.status === "draft" || d.status === "rejected");

  const setLine = useMutation({
    mutationFn: (p: { item_id: number; amount: number | null }) => api.send<Detail>("PUT", `/records/${recordId}/lines`, p),
    onSuccess: (data) => {
      qc.setQueryData(["payroll-record", tenant, recordId], data);
      void qc.invalidateQueries({ queryKey: ["payroll-records", tenant] });
      setEdit({});
      notice.ok("Сохранено, итог пересчитан");
    },
    onError: notice.fail
  });

  const lineOf = (id: number) => d?.lines.find((l) => l.item_id === id && !l.corr_key);
  const editableManual = items.filter((i) => canEditManualAmount({ editable: true, item: i, line: lineOf(i.id) }));
  const a = d?.calc_snapshot.attendance ?? {};
  const k = d?.calc_snapshot.kpi ?? {};
  const kpiBoard = isKpiBoardFocus(focus);
  const focusId = typeof focus === "number" ? focus : null;
  const focusLine = focusId != null ? d?.lines.find((l) => l.item_id === focusId && !l.corr_key) ?? null : null;
  const firstKpiItemId = d?.lines.find((l) => l.source === "kpi")?.item_id ?? null;
  const showFull = focus == null;
  const showKpiPanel = shouldShowKpiCardsPanel({ focus, focusLine });
  const showArticlePanel = focusLine != null && !isKpiFocusLine(focusLine);

  return (
    <PayrollModal
      open={recordId != null}
      onClose={onClose}
      title={
        d ? (
          <button type="button" className="text-left hover:underline" onClick={() => setFocus(null)} title="Показать все данные">
            {kpiBoard ? `KPI — ${d.user.fio}` : d.user.fio} — {String(d.month).padStart(2, "0")}.{d.year}
          </button>
        ) : (
          "Загрузка…"
        )
      }
      width={showArticlePanel ? "sm:max-w-[420px]" : "sm:max-w-[1080px]"}
    >
      {notice.element}
      {d ? (
        <div className="space-y-4">
          {!kpiBoard ? (
            <div className="flex flex-wrap items-center gap-3 text-[13px]">
              <StatusBadge map={RECORD_STATUS} status={d.status} />
              <button type="button" className="text-foreground/80 hover:underline" onClick={() => setFocus(null)}>
                {roleLabel(d.user.role)}
                {d.user.code ? ` · ${d.user.code}` : ""}
              </button>
              {!showArticlePanel ? (
                <span className="text-[12px] text-muted-foreground">Расчёт: {fmtDateTime(d.calculated_at)}</span>
              ) : null}
              {d.calc_error ? <span className="text-rose-700">{d.calc_error}</span> : null}
              {d.rejected_reason ? <span className="text-amber-800">Причина отклонения: {d.rejected_reason}</span> : null}
            </div>
          ) : null}

          {showFull || kpiBoard ? (
            <div className="flex flex-wrap gap-3">
              <Stat label="Полный оклад" value={money(d.calc_snapshot.base?.base_full ?? 0)} onClick={() => setFocus(null)} />
              <Stat label="Отработано" value={`${a.worked ?? 0} из ${a.plan_days ?? 0} дн.`} onClick={() => setFocus(null)} />
              <Stat label="Отпуск / больничный / прогул" value={`${a.vacation ?? 0} / ${a.sick ?? 0} / ${a.absent ?? 0}`} />
              <Stat
                label="KPI факт / план"
                value={`${money(k.fact_total?.cost ?? 0)} / ${money(k.plan_total?.cost ?? 0)}`}
                onClick={firstKpiItemId != null ? () => setFocus("kpi") : undefined}
              />
              <Stat label="Возвраты" value={money(k.returned_sum ?? 0)} />
            </div>
          ) : null}

          {showFull
            ? (d.calc_snapshot.warnings ?? []).map((w) => (
                <PayrollModalNote key={w} tone="warn">
                  {payrollWarnText(w)}
                </PayrollModalNote>
              ))
            : null}

          {showKpiPanel || showArticlePanel ? (
            <PayrollRecordFocusPanel
              line={kpiBoard ? null : focusLine}
              kpiBoard={kpiBoard || (showFull && !showArticlePanel)}
              lines={d.lines}
              bonusLinks={d.bonus_links ?? []}
              kpiGroups={d.kpi_groups ?? []}
              tradeDirection={d.trade_direction}
              baseSalary={d.calc_snapshot.base?.base_full ?? d.base_salary}
              planDays={a.plan_days}
              workedDays={a.worked}
              itemParts={d.calc_snapshot.base?.item_parts ?? null}
              kpi={d.calc_snapshot.kpi}
              onShowAll={() => setFocus("kpi")}
            />
          ) : null}

          {!kpiBoard && showFull && editable && editableManual.length ? (
            <PayrollModalSection title="Ручные суммы (без формулы)">
              <div className="grid gap-2 sm:grid-cols-2">
                {editableManual.map((it) => {
                  const cur = lineOf(it.id);
                  const val = edit[it.id] ?? (cur ? String(cur.amount) : "");
                  const yellow = isManualYellowCell({ item: it, line: cur });
                  return (
                    <div key={it.id} className="flex items-center gap-2">
                      <span className="w-40 truncate text-[13px]" title={it.name}>
                        {it.name}
                      </span>
                      <GroupedNumberInput
                        value={val}
                        maxFractionDigits={2}
                        placeholder="0"
                        onValueChange={(v) => setEdit((s) => ({ ...s, [it.id]: v }))}
                        className={cn(PAYROLL_INPUT, yellow && YELLOW)}
                      />
                      <PayrollIconAction
                        tone="success"
                        label="Сохранить"
                        disabled={edit[it.id] == null || setLine.isPending}
                        onClick={() => setLine.mutate({ item_id: it.id, amount: val.trim() === "" ? null : parseAmount(val) })}
                      >
                        <Save />
                      </PayrollIconAction>
                    </div>
                  );
                })}
              </div>
            </PayrollModalSection>
          ) : null}

          {!kpiBoard && showFull && (d.advances.length || d.payouts.length) ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <PayrollModalSection title="Авансы">
                {d.advances.map((x) => (
                  <div key={x.id} className="flex items-center justify-between border-t border-[var(--pr-line)] py-1.5 text-[13px] first:border-t-0">
                    <span className="text-muted-foreground">
                      #{x.id} · {fmtDateTime(x.created_at)}
                    </span>
                    <span className="flex items-center gap-2 tabular-nums">
                      {money(x.amount)} <StatusBadge map={ADVANCE_STATUS} status={x.status} />
                    </span>
                  </div>
                ))}
              </PayrollModalSection>
              <PayrollModalSection title="Выплаты кассы">
                {d.payouts.map((x) => (
                  <div
                    key={x.id}
                    className={cn(
                      "flex justify-between border-t border-[var(--pr-line)] py-1.5 text-[13px] first:border-t-0",
                      x.status === "reversed" && "line-through opacity-60"
                    )}
                  >
                    <span className="text-muted-foreground">
                      {x.kind === "advance" ? "Аванс" : "Зарплата"} · {fmtDateTime(x.paid_at)}
                    </span>
                    <span className="tabular-nums">
                      {money(x.amount)} {x.currency}
                    </span>
                  </div>
                ))}
              </PayrollModalSection>
            </div>
          ) : null}
        </div>
      ) : null}
    </PayrollModal>
  );
}
