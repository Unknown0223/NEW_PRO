import { prisma } from "../../../config/database";
import { salesChannelDisplayName } from "../../clients/clients.helpers";
import { tradeDirectionDisplayFromRef } from "../../sales-directions/trade-direction-display.pure";

export async function loadSalesChannelNameRows(
  tenantId: number
): Promise<Array<{ code: string | null; name: string }>> {
  return prisma.salesChannelRef.findMany({
    where: { tenant_id: tenantId, is_active: true },
    select: { code: true, name: true }
  });
}

export function orderSalesChannelLabel(
  raw: string | null | undefined,
  rows: Array<{ code: string | null; name: string }>
): string | null {
  return salesChannelDisplayName(raw, rows);
}

export function orderTradeDirectionLabel(
  row: { code: string | null; name: string } | null | undefined,
  legacy: string | null | undefined,
  slotFallback?: string | null
): string | null {
  return (
    tradeDirectionDisplayFromRef(row, legacy ?? null) ??
    (slotFallback?.trim() ? slotFallback.trim() : null)
  );
}
