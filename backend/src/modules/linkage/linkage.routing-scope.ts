/**
 * Qaytarish ombori — faqat qabul manzili; mijoz/agent/ekspeditor kesimini cheklamaydi.
 * Savdo omborlari esa tarix/link orqali routing mastersni toraytiradi.
 */

export type RoutingMasterScope = {
  client_ids: Set<number>;
  agent_ids: Set<number>;
  expeditor_ids: Set<number>;
  /** true: client/agent/expeditor intersectga kirmaydi */
  routing_unrestricted?: boolean;
};

export function isReturnStockPurpose(stockPurpose: string | null | undefined): boolean {
  return (stockPurpose ?? "").trim().toLowerCase() === "return";
}

/** Routing chekloviga kiradigan scope'lar (return ombor chiqarib tashlanadi). */
export function routingScopesForIntersect<T extends RoutingMasterScope>(scopes: T[]): T[] {
  return scopes.filter((s) => !s.routing_unrestricted);
}
