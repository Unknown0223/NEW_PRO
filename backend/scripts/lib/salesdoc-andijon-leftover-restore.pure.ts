/** SalesDoctor solishtirishda qolib ketgan Andijon mijozlarini restore planlash. */

export type LeftoverArchiveClient = {
  clientCode: string;
  name: string;
  phone: string | null;
  address: string | null;
  region: string | null;
  city: string | null;
  district: string | null;
  notes: string | null;
  legalName: string | null;
  agentCode: string | null;
  balance: number;
  latitude: number | null;
  longitude: number | null;
  responsiblePerson: string | null;
  landmark: string | null;
  inn: string | null;
  priceType: string | null;
  neighborhood: string | null;
  street: string | null;
  houseNumber: string | null;
  gpsText: string | null;
  zone: string | null;
};

export type LeftoverArchiveOrderItem = {
  sku: string;
  name: string;
  qty: number;
  price: number;
  total: number;
  isBonus: boolean;
  exchangeLineKind: string | null;
};

export type LeftoverArchiveOrder = {
  clientCode: string;
  number: string;
  orderType: string;
  status: string;
  totalSum: number;
  createdAt: string;
  comment: string | null;
  priceType: string | null;
  paymentMethodRef: string | null;
  isConsignment: boolean;
  consignmentDueDate: string | null;
  items: LeftoverArchiveOrderItem[];
};

export type LeftoverArchivePayment = {
  clientCode: string;
  number: string;
  entryKind: string;
  amount: number;
  paymentType: string;
  note: string | null;
  workflowStatus: string;
  paidAt: string | null;
  confirmedAt: string | null;
  orderNumber: string | null;
  sourceCreatedBy: string | null;
};

export type ExistingLeftoverClient = {
  id: number;
  clientCode: string;
  name: string;
  warehouseId: number | null;
  balance: number | null;
  agentId: number | null;
};

export type ExistingLeftoverOrder = {
  number: string;
  clientId: number;
  clientCode: string | null;
};

export type LeftoverRestorePlan = {
  createClients: LeftoverArchiveClient[];
  updateClients: Array<{
    clientId: number;
    archive: LeftoverArchiveClient;
    moveToAndijon: boolean;
  }>;
  insertOrders: LeftoverArchiveOrder[];
  /** Raqam bor, lekin boshqa client_code da — target ga ko‘chirish. */
  reattachOrders: Array<{ number: string; fromClientId: number; toClientCode: string }>;
  insertPayments: LeftoverArchivePayment[];
  upsertBalances: Array<{ clientCode: string; balance: number }>;
};

export function planAndijonLeftoverRestore(input: {
  archiveClients: LeftoverArchiveClient[];
  archiveOrders: LeftoverArchiveOrder[];
  archivePayments: LeftoverArchivePayment[];
  existingByCode: Map<string, ExistingLeftoverClient>;
  andijonWarehouseId: number;
  existingOrders: ExistingLeftoverOrder[] | Set<string>;
  existingPaymentNumbers: Set<string>;
}): LeftoverRestorePlan {
  const createClients: LeftoverArchiveClient[] = [];
  const updateClients: LeftoverRestorePlan["updateClients"] = [];
  for (const c of input.archiveClients) {
    const ex = input.existingByCode.get(c.clientCode);
    if (!ex) {
      createClients.push(c);
      continue;
    }
    updateClients.push({
      clientId: ex.id,
      archive: c,
      moveToAndijon: ex.warehouseId !== input.andijonWarehouseId
    });
  }

  const orderIndex = new Map<string, ExistingLeftoverOrder>();
  if (input.existingOrders instanceof Set) {
    for (const number of input.existingOrders) {
      orderIndex.set(number, { number, clientId: 0, clientCode: null });
    }
  } else {
    for (const o of input.existingOrders) orderIndex.set(o.number, o);
  }

  const insertOrders: LeftoverArchiveOrder[] = [];
  const reattachOrders: LeftoverRestorePlan["reattachOrders"] = [];
  for (const o of input.archiveOrders) {
    const hit = orderIndex.get(o.number);
    if (!hit) {
      insertOrders.push(o);
      continue;
    }
    if (hit.clientId > 0 && hit.clientCode !== o.clientCode) {
      reattachOrders.push({
        number: o.number,
        fromClientId: hit.clientId,
        toClientCode: o.clientCode
      });
    }
  }
  const insertPayments = input.archivePayments.filter(
    (p) => !input.existingPaymentNumbers.has(p.number)
  );

  return {
    createClients,
    updateClients,
    insertOrders,
    reattachOrders,
    insertPayments,
    upsertBalances: input.archiveClients.map((c) => ({
      clientCode: c.clientCode,
      balance: Math.round(c.balance * 100) / 100
    }))
  };
}
