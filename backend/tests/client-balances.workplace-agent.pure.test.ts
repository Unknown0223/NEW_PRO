import { describe, expect, it } from "vitest";
import {
  agentForBalanceRow,
  clientIdsMatchingWorkplace,
  resolveWorkplaceAgentId
} from "../src/modules/client-balances/client-balances.workplace-agent.pure";

describe("resolveWorkplaceAgentId", () => {
  it("slotdagi joriy xodim kartadan ustun", () => {
    expect(resolveWorkplaceAgentId({ cardAgentId: 57, slotAgentId: 56, slotUserId: 56 })).toBe(56);
  });

  it("slot xodimi yo‘q bo‘lsa slot agenti, karta emas", () => {
    expect(resolveWorkplaceAgentId({ cardAgentId: 57, slotAgentId: 56, slotUserId: null })).toBe(
      56
    );
  });

  it("ikkalasi ishlasa va oxirgi zakazni slot agenti urgan bo‘lsa — slot agenti", () => {
    expect(
      resolveWorkplaceAgentId({
        cardAgentId: 31,
        slotAgentId: 31,
        slotUserId: 33,
        slotAgentHasOpenSlot: true,
        lastOrderAgentId: 31
      })
    ).toBe(31);
  });

  it("ikkalasi ishlasa va oxirgi zakazni slot egasi urgan bo‘lsa — slot egasi", () => {
    expect(
      resolveWorkplaceAgentId({
        cardAgentId: 57,
        slotAgentId: 60,
        slotUserId: 61,
        slotAgentHasOpenSlot: true,
        lastOrderAgentId: 61
      })
    ).toBe(61);
  });

  it("ikkalasi ishlasa va zakaz yo‘q bo‘lsa — slot egasi", () => {
    expect(
      resolveWorkplaceAgentId({
        cardAgentId: 31,
        slotAgentId: 31,
        slotUserId: 33,
        slotAgentHasOpenSlot: true,
        lastOrderAgentId: null
      })
    ).toBe(33);
  });

  it("slot agentining ochiq ish o‘rni yo‘q bo‘lsa, slot egasi oladi", () => {
    expect(
      resolveWorkplaceAgentId({
        cardAgentId: 31,
        slotAgentId: 32,
        slotUserId: 96,
        slotAgentHasOpenSlot: false
      })
    ).toBe(96);
  });

  it("slot yo‘q bo‘lsa karta agenti", () => {
    expect(resolveWorkplaceAgentId({ cardAgentId: 57, slotAgentId: null, slotUserId: null })).toBe(
      57
    );
  });
});

describe("clientIdsMatchingWorkplace", () => {
  const setoraCardBomuratovSlot = {
    clientId: 69882,
    cardAgentId: 57,
    slotAgentId: 56,
    slotUserId: null as number | null
  };

  it("filtr ish o‘rnidagi agentni oladi, kartadagi boshqa agentni emas", () => {
    expect(clientIdsMatchingWorkplace([setoraCardBomuratovSlot], [56])).toEqual([69882]);
    expect(clientIdsMatchingWorkplace([setoraCardBomuratovSlot], [57])).toEqual([]);
  });

  it("filtr zakazni urgan slot agentini oladi, boshqa slot egasini emas", () => {
    const row = {
      clientId: 67574,
      cardAgentId: 31,
      slotAgentId: 31,
      slotUserId: 33,
      slotAgentHasOpenSlot: true,
      lastOrderAgentId: 31
    };
    expect(clientIdsMatchingWorkplace([row], [31])).toEqual([67574]);
    expect(clientIdsMatchingWorkplace([row], [33])).toEqual([]);
  });

  it("tanlangan agentda ish o‘rni yo‘q mijoz chiqmaydi", () => {
    expect(
      clientIdsMatchingWorkplace(
        [{ clientId: 1, cardAgentId: 57, slotAgentId: 57, slotUserId: null }],
        [56]
      )
    ).toEqual([]);
  });
});

describe("agentForBalanceRow", () => {
  const setora = { id: 57, name: "Setora Shamilova" };
  const bomuratov = { id: 56, name: "Bomuratov Ulug'bek" };

  it("qator ish o‘rnidagi agentni ko‘rsatadi, kartadagini emas", () => {
    expect(agentForBalanceRow(setora, 56, new Map([[56, bomuratov]]))).toEqual(bomuratov);
  });

  it("ish o‘rni karta bilan bir xil bo‘lsa karta agenti qoladi", () => {
    expect(agentForBalanceRow(setora, 57, new Map())).toEqual(setora);
  });
});
