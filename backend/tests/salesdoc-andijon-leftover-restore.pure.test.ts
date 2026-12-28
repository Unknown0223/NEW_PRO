import { describe, expect, it } from "vitest";
import { planAndijonLeftoverRestore } from "../scripts/lib/salesdoc-andijon-leftover-restore.pure";

const clients = [
  {
    clientCode: "u7_1196",
    name: "Dorixona 24/7",
    phone: "+998",
    address: "BOSTON",
    region: "ANDIJON VILOYATI",
    city: "Ташкент",
    district: "ANDIJONSHAXAR",
    notes: null,
    legalName: "Robiya Farm",
    agentCode: "PMAND008",
    balance: -387000,
    latitude: 1,
    longitude: 2,
    responsiblePerson: null,
    landmark: null,
    inn: null,
    priceType: null,
    neighborhood: null,
    street: null,
    houseNumber: null,
    gpsText: null,
    zone: null
  },
  {
    clientCode: "c8_246",
    name: "BEK FARM",
    phone: null,
    address: null,
    region: null,
    city: null,
    district: null,
    notes: null,
    legalName: null,
    agentCode: "PMAND003",
    balance: -11300,
    latitude: null,
    longitude: null,
    responsiblePerson: null,
    landmark: null,
    inn: null,
    priceType: null,
    neighborhood: null,
    street: null,
    houseNumber: null,
    gpsText: null,
    zone: null
  }
];

describe("planAndijonLeftoverRestore", () => {
  it("plans create/update, missing orders/payments, and balance upserts (Excel leftover)", () => {
    const existing = new Map([
      [
        "c8_246",
        {
          id: 62867,
          clientCode: "c8_246",
          name: "BALTAYEV HOSIYAT",
          warehouseId: 2,
          balance: -11300,
          agentId: null
        }
      ],
      [
        "u7_1196",
        {
          id: 64438,
          clientCode: "u7_1196",
          name: "Dorixona 24/7",
          warehouseId: 3,
          balance: 0,
          agentId: 11
        }
      ]
    ]);

    const plan = planAndijonLeftoverRestore({
      archiveClients: clients,
      archiveOrders: [
        {
          clientCode: "u7_1196",
          number: "d0_6527",
          orderType: "order",
          status: "delivered",
          totalSum: 351000,
          createdAt: "2026-04-21T01:00:00.000Z",
          comment: null,
          priceType: "Naxt",
          paymentMethodRef: "pm-naxt",
          isConsignment: false,
          consignmentDueDate: null,
          items: []
        },
        {
          clientCode: "u7_1196",
          number: "d0_8241",
          orderType: "order",
          status: "delivered",
          totalSum: 387000,
          createdAt: "2026-08-17T01:00:00.000Z",
          comment: null,
          priceType: "Naxt",
          paymentMethodRef: "pm-naxt",
          isConsignment: false,
          consignmentDueDate: null,
          items: []
        }
      ],
      archivePayments: [
        {
          clientCode: "u7_1196",
          number: "t5_13307",
          entryKind: "payment",
          amount: 351000,
          paymentType: "Naxt",
          note: null,
          workflowStatus: "confirmed",
          paidAt: "2026-04-21T07:58:00.000Z",
          confirmedAt: "2026-04-21T07:58:00.000Z",
          orderNumber: "d0_6527",
          sourceCreatedBy: null
        }
      ],
      existingByCode: existing,
      andijonWarehouseId: 2,
      existingOrders: [],
      existingPaymentNumbers: new Set()
    });

    expect(plan.createClients).toEqual([]);
    expect(plan.updateClients).toEqual([
      {
        clientId: 64438,
        archive: clients[0],
        moveToAndijon: true
      },
      {
        clientId: 62867,
        archive: clients[1],
        moveToAndijon: false
      }
    ]);
    expect(plan.insertOrders.map((o) => o.number)).toEqual([
      "d0_6527",
      "d0_8241"
    ]);
    expect(plan.reattachOrders).toEqual([]);
    expect(plan.insertPayments.map((p) => p.number)).toEqual(["t5_13307"]);
    expect(plan.upsertBalances).toEqual([
      { clientCode: "u7_1196", balance: -387000 },
      { clientCode: "c8_246", balance: -11300 }
    ]);
  });

  it("reattaches order numbers owned by another client code", () => {
    const plan = planAndijonLeftoverRestore({
      archiveClients: [clients[0]!],
      archiveOrders: [
        {
          clientCode: "u7_1196",
          number: "d0_6527",
          orderType: "order",
          status: "delivered",
          totalSum: 351000,
          createdAt: "2026-04-21T01:00:00.000Z",
          comment: null,
          priceType: "Naxt",
          paymentMethodRef: "pm-naxt",
          isConsignment: false,
          consignmentDueDate: null,
          items: []
        }
      ],
      archivePayments: [],
      existingByCode: new Map([
        [
          "u7_1196",
          {
            id: 64438,
            clientCode: "u7_1196",
            name: "Dorixona 24/7",
            warehouseId: 2,
            balance: 0,
            agentId: 11
          }
        ]
      ]),
      andijonWarehouseId: 2,
      existingOrders: [
        { number: "d0_6527", clientId: 101204, clientCode: "f1-u7_1196" }
      ],
      existingPaymentNumbers: new Set()
    });
    expect(plan.insertOrders).toEqual([]);
    expect(plan.reattachOrders).toEqual([
      {
        number: "d0_6527",
        fromClientId: 101204,
        toClientCode: "u7_1196"
      }
    ]);
  });

  it("skips orders already on target and creates missing client", () => {
    const plan = planAndijonLeftoverRestore({
      archiveClients: [clients[0]!],
      archiveOrders: [
        {
          clientCode: "u7_1196",
          number: "d0_6527",
          orderType: "order",
          status: "delivered",
          totalSum: 351000,
          createdAt: "2026-04-21T01:00:00.000Z",
          comment: null,
          priceType: "Naxt",
          paymentMethodRef: "pm-naxt",
          isConsignment: false,
          consignmentDueDate: null,
          items: []
        }
      ],
      archivePayments: [],
      existingByCode: new Map(),
      andijonWarehouseId: 2,
      existingOrders: new Set(["d0_6527"]),
      existingPaymentNumbers: new Set()
    });
    expect(plan.createClients.map((c) => c.clientCode)).toEqual(["u7_1196"]);
    expect(plan.updateClients).toEqual([]);
    expect(plan.insertOrders).toEqual([]);
    expect(plan.reattachOrders).toEqual([]);
  });
});
