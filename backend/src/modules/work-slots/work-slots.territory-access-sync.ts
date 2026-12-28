import type { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";

type Tx = Prisma.TransactionClient;

function norm(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, " ");
}

/** Yo‘l va uning bo‘laklari: «FV / ANDIJON VILOYATI / TUMAN» → shu nomlar. */
export function territoryMatchNames(values: string[]): string[] {
  const out = new Set<string>();
  for (const raw of values) {
    const text = raw.trim();
    if (!text) continue;
    out.add(norm(text));
    for (const part of text.split(/\s*\/\s*/)) {
      const piece = part.trim();
      if (piece) out.add(norm(piece));
    }
  }
  return [...out];
}

export function territoryIdsMatchingNames(
  rows: Array<{ id: number; name: string | null }>,
  values: string[]
): number[] {
  const wanted = new Set(territoryMatchNames(values));
  if (wanted.size === 0) return [];
  const ids: number[] = [];
  for (const row of rows) {
    const name = row.name?.trim();
    if (name && wanted.has(norm(name))) ids.push(row.id);
  }
  return ids;
}

/** Ish o‘rni hududi saqlanganda Dostupdagi territory linklarini shu nomlarga moslaydi. */
export async function syncSlotTerritoriesToAccessLinks(
  tx: Tx,
  tenantId: number,
  userId: number,
  territoryValues: string[]
): Promise<void> {
  const rows = await tx.territory.findMany({
    where: { tenant_id: tenantId, deleted_at: null },
    select: { id: true, name: true }
  });
  const ids = territoryIdsMatchingNames(rows, territoryValues);
  await tx.territoryUserLink.deleteMany({
    where: { user_id: userId, territory: { tenant_id: tenantId } }
  });
  if (ids.length === 0) return;
  await tx.territoryUserLink.createMany({
    data: ids.map((territory_id) => ({ territory_id, user_id: userId })),
    skipDuplicates: true
  });
}

/** Dostup hududi saqlanganda faol ish o‘rni hududini shu nomlar bilan yangilaydi. */
export async function syncAccessTerritoriesToActiveSlot(
  tx: Tx,
  tenantId: number,
  userId: number
): Promise<void> {
  const links = await tx.territoryUserLink.findMany({
    where: { user_id: userId, territory: { tenant_id: tenantId, deleted_at: null } },
    select: { territory: { select: { name: true } } }
  });
  const names = [
    ...new Set(links.map((l) => l.territory.name?.trim() ?? "").filter(Boolean))
  ];
  const slotLink = await tx.slotUserLink.findFirst({
    where: { user_id: userId, ended_at: null, slot: { tenant_id: tenantId } },
    select: { slot_id: true }
  });
  const territory = names[0] ?? null;
  await tx.user.update({
    where: { id: userId },
    data: { territory }
  });
  if (!slotLink) return;
  await tx.workSlot.update({
    where: { id: slotLink.slot_id },
    data: { territory, territories: names }
  });
}

/** Slot kartasida Dostupga biriktirilgan hudud nomlari ham ko‘rinsin. */
export async function accessTerritoryNamesForUser(tenantId: number, userId: number): Promise<string[]> {
  const links = await prisma.territoryUserLink.findMany({
    where: { user_id: userId, territory: { tenant_id: tenantId, deleted_at: null } },
    select: { territory: { select: { name: true } } }
  });
  return [...new Set(links.map((l) => l.territory.name?.trim() ?? "").filter(Boolean))];
}

export function mergeTerritoryLabels(existing: string[], extra: string[]): string[] {
  const seen = new Set(existing.map(norm));
  const out = [...existing];
  for (const name of extra) {
    const key = norm(name);
    if (!key || seen.has(key)) continue;
    const alreadyInPath = existing.some((item) =>
      item.split(/\s*\/\s*/).some((part) => norm(part) === key)
    );
    if (alreadyInPath) continue;
    seen.add(key);
    out.push(name.trim());
  }
  return out;
}
