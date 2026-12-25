import { useEffect, useRef, useState } from "react";
import { employeeKey } from "@salec/plans-proposal";
import {
  CalendarDays,
  Download,
  FolderOpen,
  HardDrive,
  Pencil,
  RotateCcw,
  Save,
  Trash2,
  Users
} from "lucide-react";
import type { ProposalController } from "@taklifiy/hooks/use-proposal";
import { directionLabel, kpiLabel } from "@taklifiy/lib/catalog";
import { auditTime, cellAudit } from "@taklifiy/lib/audit";
import { downloadText, periodLabelRu } from "@taklifiy/lib/format";
import { parseSharedDraft } from "@taklifiy/lib/storage";
import type { CellRefState, DraftRow } from "@taklifiy/lib/draft-rows";
import { AuditTable, CellHistoryModal } from "./audit-history";
import { DraftMatrix } from "./draft-matrix";
import { Badge, Button, Field, Modal } from "./ui";

export function DraftsPanel({ c }: { c: ProposalController }) {
  const [deleting, setDeleting] = useState<DraftRow | null>(null);
  const [resetting, setResetting] = useState(false);
  const [historyCell, setHistoryCell] = useState<CellRefState>(null);
  const [name, setName] = useState(c.sharedDraft.name);
  const fileRef = useRef<HTMLInputElement>(null);
  const draft = c.sharedDraft;
  const direction = directionLabel(c, c.context.directionId);
  const rowCount =
    c.input.datasets.reduce((n, d) => n + d.employees.length, 0) - draft.removed.length;
  useEffect(() => setName(draft.name), [draft.name]);
  const historyEntries = historyCell
    ? cellAudit(c.audit, historyCell.kpiGroupId, historyCell.key)
    : [];

  return (
    <div className="animate-enter space-y-5">
      <section className="card p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="section-title flex items-center gap-2">
              <Users size={17} className="text-brand-600" /> Один общий черновик для всех
            </h2>
            <p className="mt-1 max-w-2xl text-[11px] leading-5 text-[#8c9b91]">
              На каждый период и направление — только одна таблица. Личных копий нет: каждое
              изменение, удаление и восстановление сразу сохраняется и пишется в журнал кто / когда /
              что.
            </p>
          </div>
          <Badge tone="green" className="shrink-0">
            <Users size={11} /> ОБЩИЙ · {c.auditActor}
          </Badge>
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-[1.4fr_1fr_1fr]">
          <Field label="НАЗВАНИЕ ЧЕРНОВИКА">
            <div className="flex gap-1.5">
              <input
                className="field h-9 text-[11px]"
                aria-label="Название черновика"
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && c.renameDraft(name)}
              />
              <Button
                aria-label="Сохранить название"
                className="h-9 px-2.5"
                disabled={!name.trim() || name.trim() === draft.name}
                onClick={() => c.renameDraft(name)}
              >
                <Save size={13} />
              </Button>
            </div>
          </Field>
          <div className="rounded-lg bg-[#f7faf8] p-3">
            <p className="text-[9px] font-semibold tracking-wide text-[#8b9a90]">
              ПЕРИОД / НАПРАВЛЕНИЕ
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-[11px] font-semibold text-[#4c6256]">
              <CalendarDays size={12} /> {periodLabelRu(c.context.target)}
            </p>
            <p className="mt-0.5 text-[10px] text-[#98a69c]">
              {direction} · источник {periodLabelRu(c.context.source)}
            </p>
          </div>
          <div className="rounded-lg bg-[#f7faf8] p-3">
            <p className="text-[9px] font-semibold tracking-wide text-[#8b9a90]">ПОСЛЕДНЕЕ СОХРАНЕНИЕ</p>
            <p className="mt-1 text-[11px] font-semibold text-[#4c6256]">
              {auditTime(draft.savedAt)}
            </p>
            <p className="mt-0.5 text-[10px] text-[#98a69c]">
              {draft.updatedBy} · {rowCount} строк · {c.audit.length} записей
            </p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button
            variant="primary"
            disabled={!c.draftId || c.saving}
            onClick={() => void c.applyDraft()}
          >
            <Save size={13} /> Записать черновик в цели
          </Button>
          <Button onClick={() => c.setTab("calculator")}>
            <Pencil size={13} /> Редактировать на странице расчёта
          </Button>
          <Button onClick={() => fileRef.current?.click()}>
            <FolderOpen size={13} /> Импорт JSON
          </Button>
          <Button
            title="Скачать JSON"
            onClick={() =>
              downloadText(
                `salec-umumiy-draft-${draft.key.replace(/:/g, "-")}.json`,
                JSON.stringify(draft, null, 2),
                "application/json"
              )
            }
          >
            <Download size={13} /> Экспорт JSON
          </Button>
          <Button variant="ghost" className="hover:text-red-600" onClick={() => setResetting(true)}>
            <Trash2 size={13} /> Очистить черновик
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            aria-label="JSON-файл черновика"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              try {
                if (file.size > 5_000_000) throw new Error("Файл не должен превышать 5 МБ");
                c.importDraft(parseSharedDraft(await file.text()));
              } catch (err) {
                c.notify(err instanceof Error ? err.message : "Ошибка импорта", "error");
              }
              e.target.value = "";
            }}
          />
        </div>
        <div className="mt-4 flex items-start gap-2 rounded-lg border border-sky-100 bg-sky-50/60 p-3 text-[11px] leading-5 text-sky-800">
          <HardDrive size={15} className="mt-0.5 shrink-0" />
          <p>
            Черновик хранится <strong>на сервере</strong> (один на период + направление). Запись в
            цели работает только если целевой план — <strong>черновик</strong>; утверждённые и
            ожидающие планы не перезаписываются.
          </p>
        </div>
      </section>

      <DraftMatrix c={c} onDelete={setDeleting} onHistory={setHistoryCell} />

      {draft.removed.length > 0 && (
        <section className="card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] font-semibold text-[#5d7264]">
              Удалённые строки: {draft.removed.length}
            </p>
            <Button onClick={c.restoreAllRows}>
              <RotateCcw size={13} /> Восстановить все
            </Button>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {draft.removed.map((r) => {
              const employee = c.input.datasets
                .find((d) => d.kpiGroupId === r.kpiGroupId)
                ?.employees.find((e) => employeeKey(e.employeeId, e.workSlotId) === r.key);
              const employeeName = employee?.name ?? r.key;
              return (
                <button
                  key={`${r.kpiGroupId}:${r.key}`}
                  aria-label={`Восстановить строку ${employeeName} ${kpiLabel(c, r.kpiGroupId)}`}
                  className="flex items-center gap-1 rounded-md border border-[#e1e8e3] bg-[#f8faf9] px-2 py-1 text-[10px] text-[#6d8375] hover:border-brand-300 hover:text-brand-700"
                  onClick={() => c.restoreDraftRow(r.kpiGroupId, r.key, employeeName)}
                >
                  <RotateCcw size={10} /> {employeeName} · {kpiLabel(c, r.kpiGroupId)}
                </button>
              );
            })}
          </div>
        </section>
      )}

      <AuditTable audit={c.audit} />

      <Modal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Удалить строку?"
        subtitle={
          deleting ? `${deleting.employeeName} · ${deleting.kpiName} — будет убрана из общего черновика` : ""
        }
      >
        <p className="text-xs leading-5 text-[#839388]">
          Строка убирается из таблицы, но правила расчёта и история аудита сохраняются. Её можно
          восстановить в любой момент из раздела «Удалённые строки».
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button onClick={() => setDeleting(null)}>Отмена</Button>
          <Button
            variant="danger"
            onClick={() => {
              if (deleting)
                c.deleteDraftRow(deleting.kpiGroupId, deleting.key, deleting.employeeName);
              setDeleting(null);
            }}
          >
            Удалить
          </Button>
        </div>
      </Modal>

      <Modal
        open={resetting}
        onClose={() => setResetting(false)}
        title="Очистить общий черновик?"
        subtitle={`${draft.name} · все строки и история будут созданы заново`}
      >
        <p className="text-xs leading-5 text-[#839388]">
          Это действие нельзя отменить. При необходимости сначала скачайте JSON-копию.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button onClick={() => setResetting(false)}>Отмена</Button>
          <Button
            variant="danger"
            onClick={() => {
              c.deleteDraft();
              setResetting(false);
            }}
          >
            Очистить
          </Button>
        </div>
      </Modal>

      <CellHistoryModal
        open={Boolean(historyCell)}
        onClose={() => setHistoryCell(null)}
        employeeName={historyCell?.employeeName ?? ""}
        kpiGroupId={historyCell?.kpiGroupId ?? 0}
        entries={historyEntries}
      />
    </div>
  );
}
