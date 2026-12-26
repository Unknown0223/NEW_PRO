import { prisma } from "../../config/database";
import {
  assertTradeDirectionOwnedByTenant,
  requireTradeDirectionId
} from "./trade-direction-snapshot.pure";

/** Majburiy body direction: null OK; number → tenant ownership. */
export async function resolveRequiredTradeDirectionForTenant(
  tenantId: number,
  raw: number | null | undefined
): Promise<number | null> {
  const id = requireTradeDirectionId(raw);
  if (id == null) return null;
  const row = await prisma.tradeDirection.findFirst({
    where: { id, tenant_id: tenantId },
    select: { id: true }
  });
  assertTradeDirectionOwnedByTenant(row, id);
  return id;
}
