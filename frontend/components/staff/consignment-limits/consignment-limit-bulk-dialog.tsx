"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { getUserFacingError } from "@/lib/error-utils";
import { cn } from "@/lib/utils";
import { GroupedNumberInput } from "@/components/ui/grouped-number-input";
import { PayrollSegmentedTabs } from "@/components/payroll/kit/payroll-kit-layout";
import { PayrollPickMonth, PayrollPickSelect } from "@/components/payroll/kit/payroll-kit-picker";
import {
  PAYROLL_MODAL_INPUT,
  PayrollModal,
  PayrollModalActions,
  PayrollModalField,
  PayrollModalNote
} from "@/components/payroll/kit/payroll-kit-modal";
import {
  NO_SUPERVISOR,
  shiftYm,
  sum,
  supervisorQuery,
  toNum,
  ymKey,
  consignmentRowKey,
  type ConsignmentSupervisor
} from "@/components/staff/consignment-limits/consignment-limit-shared";
import {
  ConsignmentLimitBulkTable,
  type ConsignmentLimitBulkRow,
  type ConsignmentLimitBulkSource,
  type ConsignmentLimitBulkYm
} from "@/components/staff/consignment-limits/consignment-limit-bulk-table";

type Source = ConsignmentLimitBulkSource;
type Ym = ConsignmentLimitBulkYm;
type Row = ConsignmentLimitBulkRow;

type Props = {
  open: boolean;
  onClose: () => void;
  tenantSlug: string;
  tradeDirectionId: string;
  supervisors: ConsignmentSupervisor[];
  initialSupervisor: string;
  pageMonth: string;
  onDone: (message: string) => void;
};

const ROUND_OPTIONS = [
  { value: "1", label: "Без округления" },
  { value: "1000", label: "До 1 000" },
  { value: "10000", label: "До 10 000" },
  { value: "100000", label: "До 100 000" },
  { value: "1000000", label: "До 1 000 000" }
];

function parseYm(raw: string): Ym {
  const [y, m] = raw.split("-").map(Number);
  return y && m
    ? { year: y, month: m }
    : { year: new Date().getFullYear(), month: new Date().getMonth() + 1 };
}

/** Limitlarni bir yo‘la qo‘yish: tanlangan oy limitlari yoki reja summasining foizi (agent kesimida). */
export function ConsignmentLimitBulkDialog({
  open,
  onClose,
  tenantSlug,
  tradeDirectionId,
  supervisors,
  initialSupervisor,
  pageMonth,
  onDone
}: Props) {
  const [source, setSource] = useState<Source>("month");
  const [monthYm, setMonthYm] = useState<Ym>(() => shiftYm(parseYm(pageMonth), -1));
  const [planYm, setPlanYm] = useState<Ym>(() => parseYm(pageMonth));
  const [percent, setPercent] = useState("30");
  const [percentDebounced, setPercentDebounced] = useState("30");
  const [round, setRound] = useState("1000");
  const [supervisor, setSupervisor] = useState("");
  const [excluded, setExcluded] = useState<Set<number>>(() => new Set());
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setSource("month");
    setMonthYm(shiftYm(parseYm(pageMonth), -1));
    setPlanYm(parseYm(pageMonth));
    setSupervisor(initialSupervisor);
    setExcluded(new Set());
    setError(null);
  }, [open, pageMonth, initialSupervisor]);
  useEffect(() => {
    const t = setTimeout(() => setPercentDebounced(percent), 400);
    return () => clearTimeout(t);
  }, [percent]);

  const ym = source === "month" ? monthYm : planYm;
  const percentNum = toNum(percentDebounced);
  const ready = open && Boolean(tradeDirectionId) && (source === "month" || percentNum > 0);
  const proposalQ = useQuery({
    queryKey: [
      "consignment",
      "limit-proposal",
      tenantSlug,
      tradeDirectionId,
      source,
      ymKey(ym),
      percentNum,
      round,
      supervisor
    ],
    enabled: ready,
    queryFn: async () => {
      const qs = [
        `source=${source}`,
        `year_month=${ymKey(ym)}`,
        `trade_direction_id=${encodeURIComponent(tradeDirectionId)}`,
        source === "plan" ? `percent=${percentNum}&round=${round}` : "",
        supervisorQuery(supervisor)
      ]
        .filter(Boolean)
        .join("&");
      const { data } = await api.get<{ data: Row[] }>(
        `/api/${tenantSlug}/consignment/limits/proposal?${qs}`
      );
      return data.data;
    }
  });
  const rows = useMemo(() => proposalQ.data ?? [], [proposalQ.data]);
  useEffect(() => setExcluded(new Set()), [proposalQ.data]);

  const applicable = rows.filter((r) => r.proposed_limit != null);
  const selected = applicable.filter(
    (r) => !excluded.has(consignmentRowKey({ slot_id: r.slot_id, id: r.user_id }))
  );
  const totalBefore = selected.reduce((s, r) => s + toNum(r.current_limit), 0);
  const totalAfter = selected.reduce((s, r) => s + toNum(r.proposed_limit), 0);
  const allOn = applicable.length > 0 && selected.length === applicable.length;
  const toggle = (id: number) =>
    setExcluded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const submit = async () => {
    if (selected.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      await api.post(`/api/${tenantSlug}/consignment/limits/apply`, {
        rows: selected.map((r) => ({
          slot_id: r.slot_id,
          user_id: r.user_id > 0 ? r.user_id : undefined,
          limit_amount: String(toNum(r.proposed_limit))
        })),
        source,
        year_month: ymKey(ym),
        ...(source === "plan" ? { percent: percentNum } : {})
      });
      onDone(`Лимит установлен для ${selected.length} агентов`);
      onClose();
    } catch (e) {
      setError(getUserFacingError(e, "Не удалось установить лимиты"));
    } finally {
      setBusy(false);
    }
  };

  const supervisorOptions = [
    ...supervisors.map((s) => ({ value: String(s.id), label: s.fio })),
    { value: NO_SUPERVISOR, label: "Агенты без супервайзера" }
  ];

  return (
    <PayrollModal
      open={open}
      onClose={onClose}
      title="Установка лимитов консигнации"
      width="sm:max-w-[980px]"
      headerExtra={
        <PayrollSegmentedTabs<Source>
          variant="status"
          tabs={[
            { id: "month", label: "Лимиты прошлого месяца" },
            { id: "plan", label: "% от плана" }
          ]}
          value={source}
          onChange={setSource}
        />
      }
    >
      <div className="space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <PayrollPickMonth
            size="field"
            label={source === "month" ? "Взять лимиты месяца" : "Планы месяца"}
            value={ym}
            onChange={source === "month" ? setMonthYm : setPlanYm}
          />
          {source === "plan" ? (
            <>
              <PayrollModalField label="Процент от суммы плана, %">
                <GroupedNumberInput
                  value={percent}
                  onValueChange={setPercent}
                  maxFractionDigits={2}
                  placeholder="30"
                  className={cn(PAYROLL_MODAL_INPUT, "font-semibold")}
                />
              </PayrollModalField>
              <PayrollPickSelect
                size="field"
                label="Округление"
                placeholder="Округление"
                allowEmpty={false}
                value={round}
                options={ROUND_OPTIONS}
                onChange={setRound}
              />
            </>
          ) : null}
          <PayrollPickSelect
            size="field"
            label="Супервайзер"
            placeholder="Все супервайзеры"
            searchable={supervisorOptions.length > 8}
            value={supervisor}
            options={supervisorOptions}
            className={source === "month" ? "lg:col-span-3 lg:max-w-[320px]" : undefined}
            onChange={setSupervisor}
          />
        </div>

        <PayrollModalNote>
          {source === "month"
            ? "Каждому агенту ставится лимит, который действовал у него в выбранном месяце. Агенты без данных за этот месяц пропускаются."
            : "Лимит каждого агента = сумма его плана за месяц × процент. Агенты без плана пропускаются."}
        </PayrollModalNote>

        <ConsignmentLimitBulkTable
          source={source}
          ym={ym}
          ready={ready}
          loading={proposalQ.isLoading}
          rows={rows}
          applicable={applicable}
          excluded={excluded}
          allOn={allOn}
          onToggle={toggle}
          onToggleAll={() =>
            setExcluded(
              allOn
                ? new Set(
                    applicable.map((r) => consignmentRowKey({ slot_id: r.slot_id, id: r.user_id }))
                  )
                : new Set()
            )
          }
        />

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--pr-head)] px-3.5 py-2.5 text-[12.5px]">
          <span className="text-muted-foreground">
            Выбрано агентов:{" "}
            <span className="font-semibold text-foreground">{selected.length}</span> из{" "}
            {rows.length}
          </span>
          <span className="tabular-nums text-muted-foreground">
            Итого лимит: <span className="text-foreground">{sum(totalBefore)}</span> →{" "}
            <span className="font-bold text-[var(--pr-brand-700)]">{sum(totalAfter)}</span>
          </span>
        </div>

        {proposalQ.isError ? (
          <PayrollModalNote tone="error">
            {getUserFacingError(proposalQ.error, "Не удалось рассчитать лимиты")}
          </PayrollModalNote>
        ) : null}
        {error ? <PayrollModalNote tone="error">{error}</PayrollModalNote> : null}
        <PayrollModalActions
          onCancel={onClose}
          onSubmit={() => void submit()}
          submitLabel="Принять"
          busy={busy}
          disabled={selected.length === 0}
        />
      </div>
    </PayrollModal>
  );
}
