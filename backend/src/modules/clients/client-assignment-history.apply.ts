import { Prisma } from "@prisma/client";
import { replaceClientAgentAssignments } from "./clients.agent-assignments";
import {
  assignmentPatchesTo,
  snapshotAssignments,
  type AssignmentHistorySource,
  type AssignmentSnapshotSlot
} from "./client-assignment-history.pure";
import {
  CLIENT_SECTION_SELECT,
  TEAM_ROW_SELECT,
  insertHistoryRows,
  readTagIds
} from "./client-assignment-history.record";
import {
  SCALAR_SECTION_FIELDS,
  scalarStateFromRow,
  type HistorySection,
  type ScalarSection
} from "./client-history-sections.pure";

/** Mijozning hozirgi holati bo'lim bo'yicha (tarix formatida). */
export async function readSectionState(
  db: Prisma.TransactionClient,
  clientId: number,
  section: HistorySection
): Promise<unknown> {
  if (section === "team") {
    const rows = await db.clientAgentAssignment.findMany({
      where: { client_id: clientId },
      select: TEAM_ROW_SELECT
    });
    return snapshotAssignments(rows);
  }
  if (section === "tags") return readTagIds(db, clientId);
  const row = await db.client.findUnique({
    where: { id: clientId },
    select: CLIENT_SECTION_SELECT
  });
  return scalarStateFromRow(section, row as Record<string, unknown> | null);
}

function scalarPrismaData(
  section: ScalarSection,
  target: Record<string, unknown>
): Prisma.ClientUncheckedUpdateInput {
  const data: Record<string, unknown> = {};
  for (const f of SCALAR_SECTION_FIELDS[section]) {
    if (!(f in target)) continue;
    const v = target[f];
    data[f] = f === "credit_limit" && v != null ? Number(v) : v;
  }
  return data as Prisma.ClientUncheckedUpdateInput;
}

export type ApplyArgs = {
  tenantId: number;
  clientId: number;
  section: HistorySection;
  current: unknown;
  target: unknown;
  batchId: string;
  source: AssignmentHistorySource;
  actorUserId: number | null;
  restoreOfId: number | null;
};

/**
 * Bo'limni `target` holatiga qaytaradi va o'zgarishni tarixga yozadi.
 * Tranzaksiya ichida chaqiriladi (mijoz qatori blokirovkasi bilan).
 */
export async function applySectionTarget(
  tx: Prisma.TransactionClient,
  a: ApplyArgs
): Promise<void> {
  const ctx = {
    source: a.source,
    actorUserId: a.actorUserId,
    batchId: a.batchId,
    restoreOfId: a.restoreOfId
  };
  if (a.section === "team") {
    // Komanda o'zgarishini `replaceClientAgentAssignments` o'zi tarixga yozadi (agent/ekspeditor qarz tekshiruvi bilan).
    const patches = assignmentPatchesTo(
      a.current as AssignmentSnapshotSlot[],
      a.target as AssignmentSnapshotSlot[]
    );
    if (patches.length > 0) {
      await replaceClientAgentAssignments(tx, a.tenantId, a.clientId, patches, {
        merge: true,
        history: ctx
      });
    }
    return;
  }
  if (a.section === "tags") {
    const cur = new Set(a.current as number[]);
    const want = new Set(a.target as number[]);
    const remove = [...cur].filter((id) => !want.has(id));
    const add = [...want].filter((id) => !cur.has(id));
    if (remove.length > 0) {
      await tx.clientTagLink.deleteMany({
        where: { client_id: a.clientId, tag_id: { in: remove } }
      });
    }
    if (add.length > 0) {
      await tx.clientTagLink.createMany({
        data: add.map((tag_id) => ({ client_id: a.clientId, tag_id })),
        skipDuplicates: true
      });
    }
  } else {
    await tx.client.update({
      where: { id: a.clientId },
      data: scalarPrismaData(a.section, a.target as Record<string, unknown>)
    });
  }
  const after = await readSectionState(tx, a.clientId, a.section);
  await insertHistoryRows(tx, [
    {
      tenantId: a.tenantId,
      clientId: a.clientId,
      section: a.section,
      batchId: a.batchId,
      source: a.source,
      actorUserId: a.actorUserId,
      before: a.current,
      after,
      restoreOfId: a.restoreOfId
    }
  ]);
}
