import type { PrismaClient } from "@prisma/client";

/** test1 work-slots / payment integratsiyasi uchun 2 ta kassa. aksit ga tegmaydi. */
export const TEST1_SEED_CASH_DESK_NAMES = ["[seed] Asosiy kassa", "[seed] Filial kassa"] as const;

type CashDeskClient = { cashDesk: PrismaClient["cashDesk"] };

export async function ensureCashDesk(client: CashDeskClient, tenantId: number, name: string) {
  const found = await client.cashDesk.findFirst({
    where: { tenant_id: tenantId, name }
  });
  if (found) return found;
  return client.cashDesk.create({
    data: { tenant_id: tenantId, name, is_active: true }
  });
}

export async function ensureTest1CashDesks(client: CashDeskClient, tenantId: number) {
  const rows = [];
  for (const name of TEST1_SEED_CASH_DESK_NAMES) {
    rows.push(await ensureCashDesk(client, tenantId, name));
  }
  return rows;
}
