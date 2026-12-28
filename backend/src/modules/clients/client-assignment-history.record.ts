import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import {
  agentDelta,
  assignmentSnapshotsEqual,
  snapshotAssignments,
  type AssignmentHistorySource
} from "./client-assignment-history.pure";
import {
  scalarStateFromRow,
  sectionsForClientFields,
  sectionStateEqual,
  type HistorySection,
  type ScalarSection
} from "./client-history-sections.pure";

export type AssignmentHistoryContext = {
  source: AssignmentHistorySource;
  actorUserId: number | null;
  /** Bitta saqlash / so'rov — bir nechta mijoz va bo'lim bitta paketda. */
  batchId?: string;
  restoreOfId?: number | null;
};

export type HistoryRowInput = {
  tenantId: number;
  clientId: number;
  section: HistorySection;
  batchId: string;
  source: AssignmentHistorySource;
  actorUserId: number | null;
  before: unknown | null;
  after: unknown;
  removedAgentIds?: number[];
  addedAgentIds?: number[];
  restoreOfId?: number | null;
};

type RowBase = Omit<HistoryRowInput, "section" | "before" | "after">;

export const CLIENT_SECTION_SELECT = {
  region: true,
  district: true,
  city: true,
  neighborhood: true,
  zone: true,
  category: true,
  client_type_code: true,
  client_format: true,
  sales_channel: true,
  warehouse_id: true,
  cash_desk_id: true,
  allow_order_with_debt: true,
  allow_consignment: true,
  allow_consignment_with_debt: true,
  product_category_ref: true,
  credit_limit: true,
  price_type: true,
  is_active: true
} as const;

export const TEAM_ROW_SELECT = {
  slot: true,
  agent_id: true,
  expeditor_user_id: true,
  visit_weekdays: true,
  work_slot_id: true
} as const;

export function newAssignmentBatchId(): string {
  return randomUUID();
}

export function baseOf(
  tenantId: number,
  clientId: number,
  ctx?: AssignmentHistoryContext
): RowBase {
  return {
    tenantId,
    clientId,
    batchId: ctx?.batchId ?? newAssignmentBatchId(),
    source: ctx?.source ?? "other",
    actorUserId: ctx?.actorUserId ?? null,
    restoreOfId: ctx?.restoreOfId ?? null
  };
}

export async function insertHistoryRows(
  db: Prisma.TransactionClient,
  rows: HistoryRowInput[]
): Promise<void> {
  if (rows.length === 0) return;
  await db.clientAssignmentHistory.createMany({
    data: rows.map((r) => ({
      tenant_id: r.tenantId,
      client_id: r.clientId,
      section: r.section,
      batch_id: r.batchId,
      source: r.source,
      actor_user_id: r.actorUserId,
      before: r.before == null ? Prisma.DbNull : (r.before as Prisma.InputJsonValue),
      after: r.after as Prisma.InputJsonValue,
      removed_agent_ids: r.removedAgentIds ?? [],
      added_agent_ids: r.addedAgentIds ?? [],
      restore_of_id: r.restoreOfId ?? null
    }))
  });
}

type StateChange = { section: HistorySection; before: unknown; after: unknown };

/** Faqat haqiqatan o'zgargan bo'limlar uchun qator. */
export function stateRows(base: RowBase, changes: StateChange[]): HistoryRowInput[] {
  return changes
    .filter((c) => !sectionStateEqual(c.section, c.before, c.after))
    .map((c) => ({ ...base, section: c.section, before: c.before, after: c.after }));
}

type RawTeamRow = Parameters<typeof snapshotAssignments>[0][number];

export function teamRowInput(
  base: RowBase,
  beforeRows: readonly RawTeamRow[],
  afterRows: readonly RawTeamRow[]
): HistoryRowInput | null {
  const before = snapshotAssignments(beforeRows);
  const after = snapshotAssignments(afterRows);
  if (assignmentSnapshotsEqual(before, after)) return null;
  const delta = agentDelta(before, after);
  return {
    ...base,
    section: "team",
    before,
    after,
    removedAgentIds: delta.removed,
    addedAgentIds: delta.added
  };
}

export async function readTagIds(
  db: Prisma.TransactionClient,
  clientId: number
): Promise<number[]> {
  const links = await db.clientTagLink.findMany({
    where: { client_id: clientId },
    select: { tag_id: true }
  });
  return links.map((l) => l.tag_id).sort((a, b) => a - b);
}

/** Komanda (agent/ekspeditor/kunlar) o'zgarishini yozadi — `replaceClientAgentAssignments` dan. */
export async function recordAssignmentHistory(
  tx: Prisma.TransactionClient,
  tenantId: number,
  clientId: number,
  beforeRows: readonly RawTeamRow[],
  afterRows: readonly RawTeamRow[],
  ctx?: AssignmentHistoryContext
): Promise<void> {
  const row = teamRowInput(baseOf(tenantId, clientId, ctx), beforeRows, afterRows);
  if (row) await insertHistoryRows(tx, [row]);
}

export type TrackOptions = {
  tenantId: number;
  clientId: number;
  /** `clients` maydonlari — ularga mos bo'limlar kuzatiladi. */
  keys: Iterable<string>;
  watchTeam?: boolean;
  watchTags?: boolean;
  ctx?: AssignmentHistoryContext;
};

/**
 * `fn` dan oldin va keyin bo'limlar holatini o'qiydi, farq bo'lsa tarixga yozadi.
 * Bitta tranzaksiya ichida chaqirilishi kerak — tarix va o'zgarish birga saqlanadi.
 */
export async function trackClientSections<T>(
  tx: Prisma.TransactionClient,
  o: TrackOptions,
  fn: () => Promise<T>
): Promise<T> {
  const scalars: ScalarSection[] = sectionsForClientFields(o.keys);
  const watchTeam = o.watchTeam === true;
  const watchTags = o.watchTags === true;
  if (scalars.length === 0 && !watchTeam && !watchTags) return fn();

  const readAll = async () => ({
    client: scalars.length
      ? ((await tx.client.findUnique({
          where: { id: o.clientId },
          select: CLIENT_SECTION_SELECT
        })) as Record<string, unknown> | null)
      : null,
    team: watchTeam
      ? await tx.clientAgentAssignment.findMany({
          where: { client_id: o.clientId },
          select: TEAM_ROW_SELECT
        })
      : null,
    tags: watchTags ? await readTagIds(tx, o.clientId) : null
  });

  const before = await readAll();
  const result = await fn();
  const after = await readAll();

  const base = baseOf(o.tenantId, o.clientId, o.ctx);
  const rows: HistoryRowInput[] = [];
  if (before.team && after.team) {
    const team = teamRowInput(base, before.team, after.team);
    if (team) rows.push(team);
  }
  rows.push(
    ...stateRows(base, [
      ...scalars.map((s) => ({
        section: s as HistorySection,
        before: scalarStateFromRow(s, before.client),
        after: scalarStateFromRow(s, after.client)
      })),
      ...(watchTags ? [{ section: "tags" as const, before: before.tags, after: after.tags }] : [])
    ])
  );
  await insertHistoryRows(tx, rows);
  return result;
}

/** Ommaviy faollashtirish / nofaollashtirish — bitta paket, faqat haqiqatan o'zgarganlar. */
export async function recordBulkActiveHistory(
  db: Prisma.TransactionClient,
  o: {
    tenantId: number;
    actorUserId: number | null;
    is_active: boolean;
    rows: Array<{ id: number; is_active: boolean }>;
  }
): Promise<void> {
  const batchId = newAssignmentBatchId();
  const rows: HistoryRowInput[] = o.rows
    .filter((r) => r.is_active !== o.is_active)
    .map((r) => ({
      tenantId: o.tenantId,
      clientId: r.id,
      section: "active",
      batchId,
      source: "group_processing",
      actorUserId: o.actorUserId,
      before: { is_active: r.is_active },
      after: { is_active: o.is_active }
    }));
  await insertHistoryRows(db, rows);
}
