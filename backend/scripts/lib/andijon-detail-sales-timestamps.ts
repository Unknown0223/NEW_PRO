/** Tarixiy to‘lov sanalarini paid_at ga tenglashtirish. */
import type { PrismaClient } from "@prisma/client";

const TENANT = 1;

export async function backfillAndijonPaymentTimestamps(
  prisma: PrismaClient
): Promise<{ updated: number }> {
  const updated = await prisma.$executeRaw`
    UPDATE client_payments
    SET
      confirmed_at = COALESCE(confirmed_at, paid_at, created_at),
      received_at = COALESCE(received_at, paid_at, created_at),
      created_at = COALESCE(paid_at, created_at)
    WHERE tenant_id = ${TENANT}
      AND deleted_at IS NULL
      AND workflow_status = 'confirmed'
      AND paid_at IS NOT NULL
      AND (
        confirmed_at IS NULL
        OR received_at IS NULL
        OR created_at IS DISTINCT FROM paid_at
      )
  `;
  return { updated: Number(updated) };
}
