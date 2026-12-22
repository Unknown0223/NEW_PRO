import { prisma } from "../../config/database";
import { invalidateClientDetailCache } from "../../lib/redis-cache";
import { replaceClientAgentAssignments } from "./clients.agent-assignments";
import { appendClientAuditLog } from "./clients.audit";
import { bulkClientPatchErrorMessage } from "./clients.list";
import {
  planClientRestore,
  snapshotAssignments,
  type AssignmentSnapshotSlot,
  type HistoryEntryForRestore
} from "./client-assignment-history.pure";
import { newAssignmentBatchId } from "./client-assignment-history.record";

export type RestoreItemStatus =
  "ok" | "changed_since" | "approximate" | "noop" | "out_of_scope" | "error";

export type RestoreItemResult = {
  client_id: number;
  client_name: string | null;
  status: RestoreItemStatus;
  message: string;
};

const MESSAGES: Record<Exclude<RestoreItemStatus, "error">, string> = {
  ok: "Будет восстановлено",
  changed_since: "Клиент изменён позже — пропущен",
  approximate: "Нет точного прежнего состояния — пропущен",
  noop: "Уже в прежнем состоянии",
  out_of_scope: "Нет доступа к клиенту"
};

class DryRunRollback extends Error {}

function errorMessage(e: unknown): string {
  const ex = e as Error & { debtMessage?: string };
  if (ex?.message === "ASSIGNMENT_PERSON_HAS_DEBT" && ex.debtMessage?.trim())
    return ex.debtMessage.trim();
  return bulkClientPatchErrorMessage(ex instanceof Error ? ex.message : "UNKNOWN");
}

/**
 * dryRun: har mijoz haqiqiy tranzaksiyada sinab ko'riladi va orqaga qaytariladi —
 * nofaol agent, qarz, bir agent ikki yo'nalishda kabi xatolar oldindan ko'rinadi.
 */
export async function restoreAssignmentHistory(
  tenantId: number,
  historyIds: number[],
  visibleIds: number[] | null,
  actorUserId: number | null,
  dryRun: boolean
): Promise<{ items: RestoreItemResult[]; restored: number; skipped: number }> {
  const ids = [...new Set(historyIds.filter((n) => Number.isInteger(n) && n > 0))].slice(0, 2000);
  const rows = await prisma.clientAssignmentHistory.findMany({
    where: { tenant_id: tenantId, id: { in: ids } },
    select: { id: true, client_id: true, before: true, after: true, approximate: true }
  });
  const byClient = new Map<number, HistoryEntryForRestore[]>();
  for (const r of rows) {
    const list = byClient.get(r.client_id) ?? [];
    list.push({
      id: r.id,
      before: r.before as AssignmentSnapshotSlot[] | null,
      after: r.after as unknown as AssignmentSnapshotSlot[],
      approximate: r.approximate
    });
    byClient.set(r.client_id, list);
  }
  const clientIds = [...byClient.keys()];
  const names = new Map(
    (
      await prisma.client.findMany({
        where: { tenant_id: tenantId, id: { in: clientIds } },
        select: { id: true, name: true }
      })
    ).map((c) => [c.id, c.name])
  );
  const visible = visibleIds ? new Set(visibleIds) : null;
  const batchId = newAssignmentBatchId();
  const items: RestoreItemResult[] = [];
  let restored = 0;

  for (const clientId of clientIds) {
    const entries = byClient.get(clientId)!;
    const base = { client_id: clientId, client_name: names.get(clientId) ?? null };
    if (visible && !visible.has(clientId)) {
      items.push({ ...base, status: "out_of_scope", message: MESSAGES.out_of_scope });
      continue;
    }
    let status: RestoreItemStatus = "ok";
    let message = MESSAGES.ok;
    let patches: ReturnType<typeof planClientRestore>["patches"] = [];
    try {
      await prisma.$transaction(async (tx) => {
        const current = snapshotAssignments(
          await tx.clientAgentAssignment.findMany({
            where: { client_id: clientId },
            select: {
              slot: true,
              agent_id: true,
              expeditor_user_id: true,
              visit_weekdays: true,
              work_slot_id: true
            }
          })
        );
        const plan = planClientRestore(entries, current);
        status = plan.status;
        message = MESSAGES[plan.status];
        patches = plan.patches;
        if (plan.status !== "ok") return;
        await replaceClientAgentAssignments(tx, tenantId, clientId, plan.patches, {
          merge: true,
          history: {
            source: "restore",
            actorUserId,
            batchId,
            restoreOfId: Math.max(...entries.map((e) => e.id))
          }
        });
        if (dryRun) throw new DryRunRollback();
      });
    } catch (e) {
      if (!(e instanceof DryRunRollback)) {
        status = "error";
        message = errorMessage(e);
      }
    }
    items.push({ ...base, status, message });
    if (!dryRun && status === "ok") {
      restored += 1;
      await appendClientAuditLog(tenantId, clientId, actorUserId, "client.patch", {
        agent_assignments: patches,
        agent_assignments_merge: true,
        restore_of_history_ids: entries.map((e) => e.id)
      });
      await invalidateClientDetailCache(tenantId, clientId);
    }
  }

  const skipped = items.filter((i) => i.status !== "ok").length;
  return { items, restored, skipped };
}
