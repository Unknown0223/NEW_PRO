import { randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import {
  agentDelta,
  assignmentSnapshotsEqual,
  snapshotAssignments,
  type AssignmentHistorySource
} from "./client-assignment-history.pure";

export type AssignmentHistoryContext = {
  source: AssignmentHistorySource;
  actorUserId: number | null;
  /** Bitta saqlash / so'rov — bir nechta mijoz bitta paketda. */
  batchId?: string;
  restoreOfId?: number | null;
};

type Row = {
  slot: number;
  agent_id: number | null;
  expeditor_user_id: number | null;
  visit_weekdays: unknown;
  work_slot_id?: number | null;
};

export function newAssignmentBatchId(): string {
  return randomUUID();
}

/** O'zgarish bo'lmasa yozilmaydi. Bog'lanishni yozgan tranzaksiyaning o'zida chaqiriladi. */
export async function recordAssignmentHistory(
  tx: Prisma.TransactionClient,
  tenantId: number,
  clientId: number,
  beforeRows: readonly Row[],
  afterRows: readonly Row[],
  ctx: AssignmentHistoryContext | undefined
): Promise<void> {
  const before = snapshotAssignments(beforeRows);
  const after = snapshotAssignments(afterRows);
  if (assignmentSnapshotsEqual(before, after)) return;
  const delta = agentDelta(before, after);
  await tx.clientAssignmentHistory.create({
    data: {
      tenant_id: tenantId,
      client_id: clientId,
      batch_id: ctx?.batchId ?? newAssignmentBatchId(),
      source: ctx?.source ?? "other",
      actor_user_id: ctx?.actorUserId ?? null,
      before: before as unknown as Prisma.InputJsonValue,
      after: after as unknown as Prisma.InputJsonValue,
      removed_agent_ids: delta.removed,
      added_agent_ids: delta.added,
      restore_of_id: ctx?.restoreOfId ?? null
    }
  });
}
