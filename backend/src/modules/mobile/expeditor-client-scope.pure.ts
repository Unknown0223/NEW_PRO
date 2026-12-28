/** Mobil ekspeditor: vizit mijozi bo‘yicha filtr, to‘lov chegarasi, navigatsiya. */

export function parseOptionalPositiveInt(raw: unknown): number | null {
  if (raw == null || raw === "") return null;
  const n = typeof raw === "number" ? raw : Number.parseInt(String(raw).trim(), 10);
  if (!Number.isFinite(n) || n < 1) return null;
  return Math.trunc(n);
}

export function filterRowsByClientId<T extends { client_id?: unknown }>(
  rows: T[],
  clientId: number | null
): T[] {
  if (clientId == null || clientId < 1) return rows;
  return rows.filter((r) => Number(r.client_id) === clientId);
}

/** Musbat va cap dan oshmagan summa; aks holda 0. */
export function capExpeditorPaymentAmount(amount: number, maxPayable: number): number {
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  if (!Number.isFinite(maxPayable) || maxPayable <= 0) return 0;
  if (amount > maxPayable + 0.01) return 0;
  return amount;
}

/** Umumiy to‘lov: avval naqd zakazlar, keyin konsignatsiya. */
export function noneModeAllocationIds(cashIds: number[], consignmentIds: number[]): number[] {
  return [...cashIds, ...consignmentIds];
}

export function cashThenConsignmentRows<T extends { is_consignment?: unknown }>(rows: T[]): T[] {
  const cash = rows.filter((r) => r.is_consignment !== true);
  const consignment = rows.filter((r) => r.is_consignment === true);
  return [...cash, ...consignment];
}

export function expeditorVisitClientCardPath(clientId: number): string {
  return `/exp-debtor-client/${clientId}`;
}

export function expeditorVisitPaymentsPath(clientId: number): string {
  return `/payments?client_id=${clientId}`;
}

export function expeditorVisitReturnsPath(clientId: number): string {
  return `/exp-return-by-order?client_id=${clientId}`;
}
