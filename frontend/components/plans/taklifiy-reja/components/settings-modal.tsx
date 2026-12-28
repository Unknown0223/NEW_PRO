import { useState } from "react";
import { Settings2 } from "lucide-react";
import type { ProposalController } from "@taklifiy/hooks/use-proposal";
import { kpiLabel } from "@taklifiy/lib/catalog";
import { Button, Field, Modal, Select, Toggle } from "./ui";

export function SettingsModal({
  c,
  open,
  onClose
}: {
  c: ProposalController;
  open: boolean;
  onClose: () => void;
}) {
  const [kpiId, setKpiId] = useState(c.allKpiIds[0] ?? 1);
  const config = c.configs[String(kpiId)];
  if (!config) return null;
  const s = config.settings;
  const update = (fn: (d: typeof config) => void) => c.updateConfig(kpiId, fn);
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Настройки расчёта"
      subtitle="Статус источника, округление и прогноз MTD для выбранной группы KPI."
      wide
    >
      <Field label="ГРУППА KPI">
        <Select
          aria-label="Группа KPI настроек"
          value={kpiId}
          onChange={(e) => setKpiId(Number(e.target.value))}
        >
          {c.allKpiIds.map((id) => (
            <option key={id} value={id}>
              {kpiLabel(c, id)}
            </option>
          ))}
        </Select>
      </Field>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field label="СТАТУС СТАРОГО ПЛАНА">
          <Select
            value={s.sourceStatus}
            onChange={(e) =>
              update((d) => {
                d.settings.sourceStatus = e.target.value as typeof s.sourceStatus;
              })
            }
          >
            <option value="approved_only">Только «Утверждён»</option>
            <option value="official">Утверждён + отправлен на утверждение</option>
          </Select>
        </Field>
        <Field label="ИТОГОВОЕ ОКРУГЛЕНИЕ">
          <Select
            value={s.roundingStep}
            onChange={(e) =>
              update((d) => {
                d.settings.roundingStep = e.target.value;
              })
            }
          >
            <option value="100">До 1 сум</option>
            <option value="10000">До 100 сум</option>
            <option value="100000">До 1 000 сум</option>
            <option value="1000000">До 10 000 сум</option>
          </Select>
        </Field>
        <Field label="ПРЕДУПРЕЖДЕНИЕ О БОЛЬШОМ РОСТЕ, %">
          <input
            type="number"
            min={0}
            max={1000}
            className="field"
            value={s.growthWarningPercent}
            onChange={(e) =>
              update((d) => {
                d.settings.growthWarningPercent = Math.max(
                  0,
                  Math.min(1000, Number(e.target.value))
                );
              })
            }
          />
        </Field>
        <Field label="МЕСЯЦЫ ИСТОРИИ ДЛЯ OUTLIER">
          <input
            type="number"
            min={0}
            max={12}
            className="field"
            value={s.outlierLookbackMonths}
            onChange={(e) =>
              update((d) => {
                d.settings.outlierLookbackMonths = Math.max(
                  0,
                  Math.min(12, Number(e.target.value))
                );
              })
            }
          />
        </Field>
      </div>
      <div className="mt-4 rounded-lg border border-[#e4ebe6] p-3">
        <Toggle
          checked={s.projection.enabled}
          onChange={(enabled) =>
            update((d) => {
              d.settings.projection.enabled = enabled;
            })
          }
          label="Прогнозировать неполный месяц по рабочим дням"
          description="Только для неполного факта. На старый план не влияет."
        />
        {s.projection.enabled && (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Field label="ПРОШЕДШИЕ РАБОЧИЕ ДНИ">
              <input
                aria-label="Прошедшие рабочие дни"
                type="number"
                min={0}
                max={s.projection.totalWorkingDays}
                className="field"
                value={s.projection.elapsedWorkingDays}
                onChange={(e) =>
                  update((d) => {
                    d.settings.projection.elapsedWorkingDays = Math.max(
                      0,
                      Math.min(s.projection.totalWorkingDays, Number(e.target.value))
                    );
                  })
                }
              />
            </Field>
            <Field label="ВСЕГО РАБОЧИХ ДНЕЙ">
              <input
                aria-label="Всего рабочих дней"
                type="number"
                min={Math.max(1, s.projection.elapsedWorkingDays)}
                max={31}
                className="field"
                value={s.projection.totalWorkingDays}
                onChange={(e) =>
                  update((d) => {
                    d.settings.projection.totalWorkingDays = Math.max(
                      1,
                      Math.min(31, Number(e.target.value))
                    );
                  })
                }
              />
            </Field>
          </div>
        )}
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <Button
          onClick={() => {
            c.updateAllConfigs((d) => {
              d.settings = JSON.parse(JSON.stringify(s));
            });
            c.notify("Настройки применены ко всем группам KPI");
          }}
        >
          Применить ко всем KPI
        </Button>
        <Button variant="primary" onClick={onClose}>
          <Settings2 size={13} /> Закрыть
        </Button>
      </div>
    </Modal>
  );
}
