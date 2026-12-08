import { Prisma } from "@prisma/client";
import type {
  LeftoverArchiveClient,
  LeftoverArchiveOrder,
  LeftoverArchivePayment
} from "./salesdoc-andijon-leftover-restore.pure";

export function assertAndijonLeftoverDbTarget(allowProd: boolean) {
  const url = process.env.DATABASE_URL ?? "";
  const host = url.replace(/^.*@/, "").split("/")[0] ?? "";
  const local = host.startsWith("localhost:") || host.startsWith("127.0.0.1:");
  if (!local && !allowProd) {
    throw new Error(`faqat lokal yoki --allow-prod: ${host}`);
  }
  if (!local && allowProd && process.env.ANDIJON_PROD_APPLY !== "1") {
    throw new Error("prod uchun ANDIJON_PROD_APPLY=1 kerak");
  }
  return { host, local };
}

function asStr(v: unknown): string | null {
  if (v == null) return null;
  const s = String(v).trim();
  return s.length ? s : null;
}

export function mapLeftoverArchiveClient(
  raw: Record<string, unknown>
): LeftoverArchiveClient {
  return {
    clientCode: String(raw.client_code ?? "").slice(0, 32),
    name: String(raw.name ?? "").slice(0, 300),
    phone: asStr(raw.phone),
    address: asStr(raw.address),
    region: asStr(raw.region),
    city: asStr(raw.city),
    district: asStr(raw.district),
    notes: asStr(raw.notes),
    legalName: asStr(raw.legal_name),
    agentCode: asStr(raw.agent_code),
    balance: Number(raw.balance) || 0,
    latitude: raw.latitude == null ? null : Number(raw.latitude),
    longitude: raw.longitude == null ? null : Number(raw.longitude),
    responsiblePerson: asStr(raw.responsible_person),
    landmark: asStr(raw.landmark),
    inn: asStr(raw.inn),
    priceType: asStr(raw.price_type),
    neighborhood: asStr(raw.neighborhood),
    street: asStr(raw.street),
    houseNumber: asStr(raw.house_number),
    gpsText: asStr(raw.gps_text),
    zone: asStr(raw.zone)
  };
}

export function mapLeftoverArchiveOrder(
  raw: Record<string, unknown>
): LeftoverArchiveOrder {
  const itemsRaw = Array.isArray(raw.items) ? raw.items : [];
  return {
    clientCode: String(raw.client_code ?? "").slice(0, 32),
    number: String(raw.number ?? ""),
    orderType: String(raw.order_type ?? "order"),
    status: String(raw.status ?? "delivered"),
    totalSum: Number(raw.total_sum) || 0,
    createdAt: String(raw.created_at ?? new Date().toISOString()),
    comment: asStr(raw.comment),
    priceType: asStr(raw.price_type),
    paymentMethodRef: asStr(raw.payment_method_ref),
    isConsignment: Boolean(raw.is_consignment),
    consignmentDueDate: raw.consignment_due_date
      ? String(raw.consignment_due_date)
      : null,
    items: itemsRaw.map((it) => {
      const row = it as Record<string, unknown>;
      return {
        sku: String(row.sku ?? ""),
        name: String(row.name ?? ""),
        qty: Number(row.qty) || 0,
        price: Number(row.price) || 0,
        total: Number(row.total) || 0,
        isBonus: Boolean(row.is_bonus),
        exchangeLineKind: asStr(row.exchange_line_kind)
      };
    })
  };
}

export function mapLeftoverArchivePayment(
  raw: Record<string, unknown>
): LeftoverArchivePayment {
  return {
    clientCode: String(raw.client_code ?? "").slice(0, 32),
    number: String(raw.number ?? ""),
    entryKind: String(raw.entry_kind ?? "payment"),
    amount: Number(raw.amount) || 0,
    paymentType: String(raw.payment_type ?? "Naxt"),
    note: asStr(raw.note),
    workflowStatus: String(raw.workflow_status ?? "confirmed"),
    paidAt: raw.paid_at ? String(raw.paid_at) : null,
    confirmedAt: raw.confirmed_at ? String(raw.confirmed_at) : null,
    orderNumber: asStr(raw.order_number),
    sourceCreatedBy: asStr(raw.source_created_by)
  };
}

export function leftoverClientPrismaPatch(
  c: LeftoverArchiveClient,
  agentId: number | null
) {
  return {
    name: c.name,
    phone: c.phone,
    address: c.address,
    region: c.region,
    city: c.city,
    district: c.district,
    notes: c.notes,
    legal_name: c.legalName,
    agent_id: agentId,
    latitude:
      c.latitude == null ? null : new Prisma.Decimal(c.latitude.toFixed(8)),
    longitude:
      c.longitude == null ? null : new Prisma.Decimal(c.longitude.toFixed(8)),
    responsible_person: c.responsiblePerson,
    landmark: c.landmark,
    inn: c.inn,
    price_type: c.priceType,
    neighborhood: c.neighborhood,
    street: c.street,
    house_number: c.houseNumber,
    gps_text: c.gpsText,
    zone: c.zone,
    is_active: true
  };
}
