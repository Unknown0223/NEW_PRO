import type { PrismaClient } from "@prisma/client";

const TEST_SLOT_PREFIXES = ["TST-", "DUP-", "ROLE-", "MLT-"] as const;

/** Integratsiya testlari qoldirgan ishchi o‘rinlar seed agent loginini bloklamasin. */
export async function cleanupLeakedWorkSlotFixtures(prisma: PrismaClient, tenantId: number) {
  const leaked = await prisma.workSlot.findMany({
    where: {
      tenant_id: tenantId,
      deleted_at: null,
      OR: TEST_SLOT_PREFIXES.map((prefix) => ({ slot_code: { startsWith: prefix } }))
    },
    select: { id: true }
  });
  if (leaked.length === 0) return;
  const ids = leaked.map((row) => row.id);
  const now = new Date();
  await prisma.slotUserLink.updateMany({
    where: { tenant_id: tenantId, slot_id: { in: ids }, ended_at: null },
    data: { ended_at: now }
  });
  await prisma.workSlot.updateMany({
    where: { tenant_id: tenantId, id: { in: ids } },
    data: { deleted_at: now, is_active: false }
  });
}
