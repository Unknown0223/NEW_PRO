import { describe, expect, it } from "vitest";
import { prefixDetailDocIds } from "../scripts/lib/andijon-detail-sales-parse";
import {
  NAMANGAN_DOC_PREFIX,
  QOQON_DOC_PREFIX,
  matchDetailDealer,
  stripLegacyFilialDocPrefix,
  normalizeQoqonDocId,
  withBranchDocPrefix
} from "../scripts/lib/salesdoc-branch-doc-prefix.pure";

describe("salesdoc-branch-doc-prefix.pure", () => {
  it("prefixes order/payment/client ids once with nm_", () => {
    expect(withBranchDocPrefix("d0_529", NAMANGAN_DOC_PREFIX)).toBe("nm_d0_529");
    expect(withBranchDocPrefix("b2_3422", NAMANGAN_DOC_PREFIX)).toBe("nm_b2_3422");
    expect(withBranchDocPrefix("e6_7651", NAMANGAN_DOC_PREFIX)).toBe("nm_e6_7651");
    expect(withBranchDocPrefix("nm_d0_529", NAMANGAN_DOC_PREFIX)).toBe("nm_d0_529");
    expect(withBranchDocPrefix("", NAMANGAN_DOC_PREFIX)).toBe("");
  });

  it("prefixes Qoqon ids with qq_ (not f5-)", () => {
    expect(withBranchDocPrefix("d0_100", QOQON_DOC_PREFIX)).toBe("qq_d0_100");
    expect(withBranchDocPrefix("a0_1228", QOQON_DOC_PREFIX)).toBe("qq_a0_1228");
    expect(withBranchDocPrefix("qq_d0_100", QOQON_DOC_PREFIX)).toBe("qq_d0_100");
    expect(stripLegacyFilialDocPrefix("f5-d0_100")).toBe("d0_100");
    expect(stripLegacyFilialDocPrefix("qq_d0_100")).toBe("d0_100");
  });

  it("matches Namangan dealer in detail sales Excel", () => {
    expect(matchDetailDealer("Namangan", "namangan")).toBe(true);
    expect(matchDetailDealer("Andijon", "namangan")).toBe(false);
    expect(matchDetailDealer("Andijon", "andijon")).toBe(true);
  });

  it("matches Qoqon dealer", () => {
    expect(matchDetailDealer("Qoqon", "qoqon")).toBe(true);
    expect(matchDetailDealer("Kokand", "qoqon")).toBe(true);
    expect(matchDetailDealer("Namangan", "qoqon")).toBe(false);
  });

  it("Qoqon: fragment va - olib tashlab faqat qq_ qoldiradi", () => {
    expect(normalizeQoqonDocId("d0_529")).toBe("qq_529");
    expect(normalizeQoqonDocId("f5-a0_1228")).toBe("qq_1228");
    expect(normalizeQoqonDocId("qq_y2_2300")).toBe("qq_2300");
    expect(normalizeQoqonDocId("b2_3422")).toBe("qq_3422");
    expect(normalizeQoqonDocId("qq_529")).toBe("qq_529");
    expect(normalizeQoqonDocId("sd-qoqon-excel-align-qq_y2_2300")).toBe("qq_2300");
    expect(normalizeQoqonDocId("")).toBe("");
    expect(QOQON_DOC_PREFIX).toBe("qq_");
  });
});

describe("prefixDetailDocIds", () => {
  it("prefixes order/client/payment but leaves product untouched in lines", () => {
    const { lines, payments } = prefixDetailDocIds(
      [
        {
          orderNumber: "d0_529",
          clientCodeRaw: "f2-e6_7651",
          clientBare: "e6_7651",
          clientName: "X",
          productSellCode: "d0_30",
          agentCode: "PMNAM002",
          expeditorName: "",
          orderType: "order",
          status: "delivered",
          priceTypeKey: "1",
          priceTypeRaw: "NAXT",
          payMethodRaw: "Naxt",
          comment: "",
          createdAt: new Date("2025-11-05T01:00:00.000Z"),
          qty: 1,
          bonusQty: 0,
          sum: 100,
          dealer: "Namangan",
          address: "",
          region: "",
          inn: "",
          phone: ""
        }
      ],
      [
        {
          number: "b2_3422",
          clientCodeRaw: "k0_7607",
          clientBare: "k0_7607",
          orderNumber: "d0_376",
          tip: "Оплата",
          paymentType: "Naxt",
          amount: 300000,
          agentCode: "PMNAM003",
          expeditorName: "",
          cashName: "",
          comment: "",
          paidAt: null,
          tradeDirRaw: ""
        }
      ],
      NAMANGAN_DOC_PREFIX
    );
    expect(lines[0]!.orderNumber).toBe("nm_d0_529");
    expect(lines[0]!.clientBare).toBe("nm_e6_7651");
    expect(lines[0]!.productSellCode).toBe("d0_30");
    expect(payments[0]!.number).toBe("nm_b2_3422");
    expect(payments[0]!.orderNumber).toBe("nm_d0_376");
    expect(payments[0]!.clientBare).toBe("nm_k0_7607");
  });

  it("strips legacy f5- then applies qq_ (not qq_f5-)", () => {
    const { lines, payments } = prefixDetailDocIds(
      [
        {
          orderNumber: "f5-d0_100",
          clientCodeRaw: "f5-a0_1228",
          clientBare: "f5-a0_1228",
          clientName: "Y",
          productSellCode: "d0_8",
          agentCode: "PMQQ002",
          expeditorName: "",
          orderType: "order",
          status: "delivered",
          priceTypeKey: "1",
          priceTypeRaw: "NAXT",
          payMethodRaw: "Naxt",
          comment: "",
          createdAt: new Date("2025-11-05T01:00:00.000Z"),
          qty: 1,
          bonusQty: 0,
          sum: 100,
          dealer: "Qoqon",
          address: "",
          region: "",
          inn: "",
          phone: ""
        }
      ],
      [
        {
          number: "f5-k1_9",
          clientCodeRaw: "f5-a0_1228",
          clientBare: "a0_1228",
          orderNumber: "f5-d0_100",
          tip: "Оплата",
          paymentType: "Naxt",
          amount: 1000,
          agentCode: "PMQQ002",
          expeditorName: "",
          cashName: "",
          comment: "",
          paidAt: null,
          tradeDirRaw: ""
        }
      ],
      QOQON_DOC_PREFIX
    );
    expect(lines[0]!.orderNumber).toBe("qq_d0_100");
    expect(lines[0]!.clientBare).toBe("qq_a0_1228");
    expect(lines[0]!.productSellCode).toBe("d0_8");
    expect(payments[0]!.number).toBe("qq_k1_9");
    expect(payments[0]!.orderNumber).toBe("qq_d0_100");
  });
});
