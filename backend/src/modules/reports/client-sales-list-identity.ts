import { Prisma } from "@prisma/client";

/** CS2 ro‘yxat: mijoz manzili va firma nomi (SQL qatori). */
export type ClientSalesListIdentityRow = {
  address: string | null;
  firm_name: string | null;
};

export type ClientSalesListIdentity = {
  address: string;
  firm_name: string;
};

export function mapClientSalesListIdentity(r: ClientSalesListIdentityRow): ClientSalesListIdentity {
  return {
    address: r.address?.trim() ?? "",
    firm_name: r.firm_name?.trim() ?? ""
  };
}

/**
 * `filtered_orders` CTE ichida `c` (clients) uchun ustunlar.
 * Manzil: `clients.address`, bo‘sh bo‘lsa tuman / ko‘cha / uy bo‘laklari.
 * Firma: `clients.firm_name` ustuni yo‘q — `legal_name` (yuridik / rasmiy nom) ishlatiladi.
 */
export function clientIdentityOrderColumnsSql() {
  return Prisma.sql`COALESCE(
          NULLIF(BTRIM(c.address), ''),
          NULLIF(CONCAT_WS(', ', NULLIF(BTRIM(c.district), ''), NULLIF(BTRIM(c.street), ''), NULLIF(BTRIM(c.house_number), '')), '')
        ) AS client_address,
        c.legal_name AS client_firm_name`;
}
