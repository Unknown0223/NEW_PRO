"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import {
  TEAM_MISSING_LABELS,
  type UnmarkedTeamIssue
} from "@/lib/group-processing-team-validation.pure";
import { AlertTriangle } from "lucide-react";

function issueSummary(it: UnmarkedTeamIssue): string {
  const fields = it.missing.map((m) => TEAM_MISSING_LABELS[m]).join(", ");
  return `${it.clientName} (#${it.clientId}) · ${it.directionTitle}: не указано — ${fields}`;
}

export function GpTeamUnmarkedBanner({
  issues,
  onDismiss
}: {
  issues: UnmarkedTeamIssue[];
  onDismiss: () => void;
}) {
  if (issues.length === 0) return null;
  const uniqueClients = new Set(issues.map((i) => i.clientId)).size;
  return (
    <div
      role="alert"
      className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-900 dark:border-red-800 dark:bg-red-950/40 dark:text-red-100"
    >
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-semibold">
          <AlertTriangle className="size-4 shrink-0 text-red-600" />
          <span>
            Не заполнены поля у {uniqueClients} клиентов ({issues.length} блоков) — выделены красным
            ниже.
          </span>
        </div>
        <Button type="button" variant="ghost" size="sm" onClick={onDismiss}>
          Скрыть
        </Button>
      </div>
      <p className="mb-2 text-xs text-red-800 dark:text-red-200">
        Заполните отмеченные блоки или нажмите «Сохранить» повторно, чтобы подтвердить сохранение
        как есть.
      </p>
      <ul className="max-h-40 list-disc space-y-0.5 overflow-auto pl-5 text-xs">
        {issues.map((it) => (
          <li key={`${it.clientId}-${it.teamIdx}`}>{issueSummary(it)}</li>
        ))}
      </ul>
    </div>
  );
}

export function GpTeamUnmarkedConfirmDialog({
  open,
  issues,
  pending,
  onConfirm,
  onCancel
}: {
  open: boolean;
  issues: UnmarkedTeamIssue[];
  pending: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const uniqueClients = new Set(issues.map((i) => i.clientId)).size;
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !pending) onCancel();
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-red-700">
            <AlertTriangle className="size-5 shrink-0" />
            Остались незаполненные поля
          </DialogTitle>
          <DialogDescription>
            У <b>{uniqueClients}</b> клиентов ({issues.length} блоков) не заполнены обязательные
            поля (агент, доставщик или дни визита). Незаполненные блоки выделены красным. Если
            подтвердить, изменённые строки будут сохранены в текущем виде.
          </DialogDescription>
        </DialogHeader>
        <ul className="max-h-52 list-disc space-y-1 overflow-auto rounded-md border border-red-200 bg-red-50/60 p-3 pl-7 text-xs text-red-900">
          {issues.slice(0, 50).map((it) => (
            <li key={`${it.clientId}-${it.teamIdx}`}>{issueSummary(it)}</li>
          ))}
          {issues.length > 50 ? (
            <li className="list-none font-medium">… и ещё {issues.length - 50} блоков</li>
          ) : null}
        </ul>
        <DialogFooter className="gap-2 sm:gap-2">
          <Button type="button" variant="outline" disabled={pending} onClick={onCancel}>
            Отмена
          </Button>
          <Button type="button" variant="destructive" disabled={pending} onClick={onConfirm}>
            {pending ? "Сохранение…" : "Подтвердить и сохранить"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
