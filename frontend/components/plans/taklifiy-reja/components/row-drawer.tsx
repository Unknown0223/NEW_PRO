import { useEffect, useState } from "react";
import { AlertTriangle, Check, CircleAlert, EyeOff, Info, RotateCcw, Save } from "lucide-react";
import { parseMoneyInput, type Money } from "@salec/plans-proposal";
import type { ProposalController } from "@taklifiy/hooks/use-proposal";
import { kpiLabel } from "@taklifiy/lib/catalog";
import { fmt, formulaLabel, moneyDecimal, rowStatus } from "@taklifiy/lib/format";
import { issueMessageRu, ruleNameRu } from "@taklifiy/lib/ru";
import { Badge, Button, Field, Modal, cx } from "./ui";

export type InspectState = { key: string; kpiGroupId: number } | null;

export function RowDrawer({
  c,
  state,
  onClose
}: {
  c: ProposalController;
  state: InspectState;
  onClose: () => void;
}) {
  const kpi = state ? c.result.kpis.find((k) => k.kpiGroupId === state.kpiGroupId) : undefined;
  const row = kpi?.result.rows.find((r) => r.key === state?.key);
  const config = state ? c.configs[String(state.kpiGroupId)] : undefined;
  const [manual, setManual] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!row || !config || !state) return;
    const existing = config.overrides[row.key];
    setManual(existing ? moneyDecimal(existing.value) : row.value ? moneyDecimal(row.value) : "");
    setReason(existing?.reason ?? "");
    setError(null);
  }, [state?.key, state?.kpiGroupId, config?.overrides]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!row || !state || !config)
    return (
      <Modal open={false} onClose={onClose} title="Сотрудник">
        <div />
      </Modal>
    );
  const e = row.employee;
  const excluded = row.origin === "excluded";
  const groupName = kpiLabel(c, state.kpiGroupId);
  const saveManual = () => {
    let value: Money;
    try {
      value = parseMoneyInput(manual);
      if (BigInt(value) <= 0n) throw new Error();
    } catch {
      setError("Введите положительную сумму (не больше 2 знаков после запятой).");
      return;
    }
    if (!reason.trim()) {
      setError("Причина ручного изменения обязательна.");
      return;
    }
    c.setManual(state.kpiGroupId, row.key, { value, reason: reason.trim() });
    c.notify(`${e.name} · ${groupName}: ручной план сохранён`);
    setError(null);
  };
  return (
    <Modal
      open={Boolean(state)}
      onClose={onClose}
      title={e.name}
      subtitle={`${e.branch} · ${e.supervisor} · KPI: ${groupName}`}
      wide
    >
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <Badge tone={row.ready ? "green" : excluded ? "neutral" : "amber"}>{rowStatus(row)}</Badge>
        <Badge tone="neutral">{e.linked ? "Привязан к KPI" : "Не привязан к KPI"}</Badge>
        <span className="ml-auto text-[10px] text-[#98a49b]">Все суммы — сум</span>
      </div>
      <div className="grid gap-5 md:grid-cols-[1.1fr_1fr]">
        <section className="rounded-xl border border-[#e4ebe6] p-4">
          <h3 className="mb-3 text-xs font-semibold">Источник и пояснение расчёта</h3>
          <dl className="space-y-2 text-[11px]">
            <div className="flex justify-between">
              <dt className="text-[#8b9a90]">Чистый факт</dt>
              <dd className="numeric font-bold">{fmt(e.fact?.net)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#8b9a90]">Старый план</dt>
              <dd className="numeric">{fmt(e.previousPlan?.value)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#8b9a90]">Возвраты</dt>
              <dd className="numeric text-amber-600">{fmt(e.fact?.returns)}</dd>
            </div>
          </dl>
          <div className="mt-4 rounded-lg bg-brand-50/70 p-3">
            <p className="mb-1 text-[9px] font-semibold tracking-wide text-brand-600 uppercase">
              Цепочка расчёта
            </p>
            <p className="text-[11px] font-medium text-brand-800">
              {excluded
                ? "Строка исключена из расчёта"
                : row.origin === "manual"
                  ? `Вручную: ${config.overrides[row.key]?.reason}`
                  : formulaLabel(row.formula)}
            </p>
            <p className="numeric mt-2 text-xs text-[#658371]">
              {fmt(row.base)} → <strong className="text-brand-700">{fmt(row.value)}</strong>
            </p>
            <p className="mt-1 text-[9px] text-[#92a297]">
              После округления. Правило: {ruleNameRu(row.ruleName)}
            </p>
          </div>
          <div className="mt-4 space-y-2.5">
            {row.issues.length === 0 && (
              <p className="flex items-center gap-2 text-[11px] text-brand-600">
                <Check size={13} /> Проблем не обнаружено
              </p>
            )}
            {row.issues.map((i, n) => (
              <div key={`${i.code}-${n}`} className="flex items-start gap-2">
                <span
                  className={cx(
                    "mt-0.5 shrink-0",
                    i.severity === "blocking"
                      ? "text-red-500"
                      : i.severity === "warning"
                        ? "text-amber-500"
                        : "text-sky-500"
                  )}
                >
                  {i.severity === "blocking" ? (
                    <CircleAlert size={13} />
                  ) : i.severity === "warning" ? (
                    <AlertTriangle size={13} />
                  ) : (
                    <Info size={13} />
                  )}
                </span>
                <p className="text-[10px] leading-4 text-[#7d8e82]">{issueMessageRu(i)}</p>
              </div>
            ))}
          </div>
        </section>
        <div className="space-y-4">
          <section className="rounded-xl border border-[#e4ebe6] p-4">
            <h3 className="mb-3 text-xs font-semibold">Ввод плана вручную</h3>
            <div className="space-y-3">
              <Field label="СУММА ПРЕДЛОЖЕНИЯ, СУМ">
                <input
                  className="field numeric"
                  inputMode="decimal"
                  value={manual}
                  onChange={(ev) => setManual(ev.target.value)}
                  placeholder="Например, 120000000"
                  disabled={excluded}
                />
              </Field>
              <Field label="ПРИЧИНА (ОБЯЗАТЕЛЬНО)">
                <textarea
                  className="field h-20 resize-none py-2 leading-5"
                  maxLength={2000}
                  value={reason}
                  onChange={(ev) => setReason(ev.target.value)}
                  placeholder="Например: новый регион, разовая крупная продажа…"
                  disabled={excluded}
                />
              </Field>
              {error && <p className="text-[10px] text-red-600">{error}</p>}
              <div className="flex gap-2">
                <Button
                  variant="primary"
                  className="flex-1 text-[10px]"
                  onClick={saveManual}
                  disabled={excluded}
                >
                  <Save size={12} /> Сохранить вручную
                </Button>
                {config.overrides[row.key] && (
                  <Button
                    className="text-[10px]"
                    onClick={() => {
                      c.setManual(state.kpiGroupId, row.key, null);
                      c.notify("Ручной ввод снят. Вернулся расчёт по формуле.", "info");
                    }}
                  >
                    <RotateCcw size={12} /> Вернуть
                  </Button>
                )}
              </div>
              <p className="text-[9px] leading-4 text-[#98a49b]">
                Ручное значение выше всех формул. Причина сохраняется с черновиком и попадает в CSV.
              </p>
            </div>
          </section>
          <Button
            variant={excluded ? "secondary" : "ghost"}
            className="w-full text-[10px]"
            onClick={() => {
              c.toggleExcluded(state.kpiGroupId, row.key);
              c.notify(
                excluded ? "Ячейка возвращена в расчёт" : "Ячейка исключена из расчёта предложения",
                "info"
              );
            }}
          >
            <EyeOff size={12} /> {excluded ? "Вернуть в расчёт" : "Исключить эту ячейку из расчёта"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
