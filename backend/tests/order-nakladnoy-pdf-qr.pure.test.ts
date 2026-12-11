import { Prisma } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { buildNakladnoyPdf } from "../src/modules/orders/order-nakladnoy-pdf";
import type { NakladnoyOrderPayload } from "../src/modules/orders/order-nakladnoy-xlsx.types";

function sample(over: Partial<NakladnoyOrderPayload> = {}): NakladnoyOrderPayload {
  return {
    id: 1,
    number: "10482",
    createdAt: new Date(2026, 8, 5),
    tenantName: "Aksit",
    tenantPhone: null,
    clientName: "Andijon Market",
    clientPhone: "998901234567",
    clientBalanceNum: new Prisma.Decimal(0),
    clientAddress: "Andijon",
    clientLandmark: null,
    clientLat: null,
    clientLng: null,
    orderComment: null,
    discountSum: 0,
    currencyLabel: "UZS",
    agentLine: "",
    invoiceAgentLine: "",
    agentName: "Agent",
    agentPhone: null,
    expeditorLine: "",
    expeditorName: "Exp",
    expeditorPhone: null,
    territory: "Andijon",
    invoiceTerritory: "Andijon",
    warehouseName: null,
    agentId: 1,
    expeditorUserId: 1,
    isConsignment: false,
    paymentMethodRef: "cash",
    orderType: "order",
    lines: [
      {
        productId: 1,
        sku: "SKU1",
        barcode: null,
        name: "POMPI",
        qty: 2,
        bonusQty: 0,
        price: 1000,
        sum: 2000,
        groupTitle: "G",
        qtyPerBlock: null
      }
    ],
    paidLines: [],
    bonusLines: [],
    ...over
  };
}

describe("nakladnoy 2.1.7 PDF QR", () => {
  it("embeds a route QR image when client GPS exists", async () => {
    const withGps = await buildNakladnoyPdf("nakladnoy_expeditor", [
      sample({ clientLat: 40.782145, clientLng: 72.344215 })
    ]);
    const without = await buildNakladnoyPdf("nakladnoy_expeditor", [sample()]);
    expect(withGps.length).toBeGreaterThan(without.length + 200);
    expect(withGps.includes(Buffer.from("/Subtype /Image"))).toBe(true);
    expect(without.includes(Buffer.from("/Subtype /Image"))).toBe(false);
  });

  it("does not embed QR for warehouse PDF even with GPS", async () => {
    const withGps = await buildNakladnoyPdf("nakladnoy_warehouse", [
      sample({ clientLat: 40.782145, clientLng: 72.344215 })
    ]);
    const without = await buildNakladnoyPdf("nakladnoy_warehouse", [sample()]);
    expect(Math.abs(withGps.length - without.length)).toBeLessThan(80);
  });
});
