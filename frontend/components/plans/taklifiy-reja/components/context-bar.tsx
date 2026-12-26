import { CalendarDays, ChevronRight, Link2, RotateCcw } from "lucide-react";
import { periodKey, previousPeriod, shiftPeriod } from "@salec/plans-proposal";
import type { ProposalController } from "@taklifiy/hooks/use-proposal";
import { MONTHS_RU, periodLabelRu } from "@taklifiy/lib/format";
import { Badge, Field, Select } from "./ui";

export function ContextBar({ c }: { c: ProposalController }) {
  const { context } = c;
  const sourceStatus = c.liveMeta?.sourceMeta.status;
  const sourceFinal = sourceStatus === "final";
  const sourceFuture = false;
  const years = [...new Set([2025, 2026, 2027, 2028, context.target.year])].sort();
  const directions = c.liveMeta?.directions ?? [];
  return (
    <section className="card p-4 sm:px-5" aria-label="Контекст расчёта">
      <div className="grid grid-cols-2 gap-x-4 gap-y-3 md:grid-cols-[1.2fr_1.2fr_1.2fr_.7fr]">
        <Field label="ЦЕЛЕВОЙ МЕСЯЦ" className="col-span-2 md:col-span-1">
          <div className="flex gap-1.5">
            <span className="min-w-0 flex-1">
              <Select
                aria-label="Целевой месяц"
                value={context.target.month}
                onChange={(e) =>
                  c.changeContext({ target: { ...context.target, month: Number(e.target.value) } })
                }
              >
                {MONTHS_RU.map((m, i) => (
                  <option key={m} value={i + 1}>
                    {m}
                  </option>
                ))}
              </Select>
            </span>
            <span className="w-[92px] shrink-0">
              <Select
                aria-label="Целевой год"
                className="px-2"
                value={context.target.year}
                onChange={(e) =>
                  c.changeContext({ target: { ...context.target, year: Number(e.target.value) } })
                }
              >
                {years.map((y) => (
                  <option key={y}>{y}</option>
                ))}
              </Select>
            </span>
          </div>
        </Field>
        <Field label="НАПРАВЛЕНИЕ">
          <Select
            aria-label="Направление"
            value={context.directionId}
            onChange={(e) => c.changeContext({ directionId: Number(e.target.value) })}
          >
            {directions.length === 0 ? (
              <option value={context.directionId}>Загрузка…</option>
            ) : (
              directions.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))
            )}
          </Select>
        </Field>
        <Field label="ИСТОЧНИК / ПРОШЛЫЙ МЕСЯЦ">
          <Select
            aria-label="Исходный месяц"
            value={periodKey(context.source)}
            onChange={(e) => {
              const [year, month] = e.target.value.split("-").map(Number);
              c.setSource({ year, month });
            }}
          >
            {Array.from({ length: 6 }, (_, i) => {
              const p = shiftPeriod(context.target, -(i + 1));
              return (
                <option key={periodKey(p)} value={periodKey(p)}>
                  {MONTHS_RU[p.month - 1]} {p.year}
                </option>
              );
            })}
          </Select>
        </Field>
        <Field label="ПОКАЗАТЕЛЬ">
          <div className="field flex items-center justify-between bg-[#fafbfa] text-[#65786c]">
            Сумма<Badge tone="neutral">UZS</Badge>
          </div>
        </Field>
      </div>
      <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[#eef1ef] pt-3 text-[10px] text-[#8a968e]">
        <span className="flex items-center gap-1.5">
          <CalendarDays size={12} />
          <span>Статус источника:</span>
          {sourceFinal ? (
            <Badge tone="green">Закрытый месяц</Badge>
          ) : sourceFuture ? (
            <Badge tone="red">Будущий месяц · нет данных</Badge>
          ) : (
            <Badge tone="amber">Неполный месяц</Badge>
          )}
        </span>
        <span className="hidden items-center gap-1.5 sm:flex">
          <Link2 size={11} />
          {periodLabelRu(context.source)}
          <ChevronRight size={10} />
          {periodLabelRu(context.target)}
        </span>
        <span className="hidden md:inline">
          Все группы KPI показаны в рамках одного направления
        </span>
        <button
          onClick={() => c.setSource(previousPeriod(context.target))}
          className="ml-auto flex items-center gap-1 text-brand-600 hover:text-brand-800"
        >
          <RotateCcw size={11} /> Вернуть прошлый месяц
        </button>
      </div>
    </section>
  );
}
