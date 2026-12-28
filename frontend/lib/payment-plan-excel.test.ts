import { describe, expect, it } from "vitest";
import {
  buildPaymentPlanTemplateAoa,
  parsePaymentPlanMatrix,
  parsePlanAmount
} from "./payment-plan-excel";

const agents = [
  { user_id: 11, name: "Aliyev Vali", code: "PMAND008", branch: "Andijon", plan: 200_000_000 },
  { user_id: 12, name: "Karimov Ali", code: null, branch: "Andijon", plan: 0 }
];

describe("parsePlanAmount", () => {
  it("bo'shliq va vergulni tushunadi", () => {
    expect(parsePlanAmount("200 000 000")).toBe(200_000_000);
    expect(parsePlanAmount("1500,5")).toBe(1500.5);
    expect(parsePlanAmount(3000)).toBe(3000);
  });
  it("noto'g'ri qiymat — null", () => {
    expect(parsePlanAmount("abc")).toBeNull();
    expect(parsePlanAmount(-5)).toBeNull();
    expect(parsePlanAmount("")).toBeNull();
  });
});

describe("payment plan Excel", () => {
  it("shablon → o'qish aylanib qaytadi", () => {
    const aoa = buildPaymentPlanTemplateAoa(agents);
    const res = parsePaymentPlanMatrix(aoa, agents);
    expect(res.rows).toEqual([
      { user_id: 11, amount: 200_000_000 },
      { user_id: 12, amount: 0 }
    ]);
    expect(res.errors).toEqual([]);
  });

  it("kod bo'yicha, kod bo'lmasa ism bo'yicha topadi", () => {
    const res = parsePaymentPlanMatrix(
      [
        ["Код", "Агент", "Филиал", "План оплаты"],
        ["pmand008", "", "", "150000000"],
        ["", "karimov ali", "", "90 000 000"]
      ],
      agents
    );
    expect(res.rows).toEqual([
      { user_id: 11, amount: 150_000_000 },
      { user_id: 12, amount: 90_000_000 }
    ]);
  });

  it("topilmagan agent va noto'g'ri summa — xato ro'yxatida", () => {
    const res = parsePaymentPlanMatrix(
      [
        ["Код", "Агент", "Филиал", "План оплаты"],
        ["X1", "Nomalum", "", "100"],
        ["PMAND008", "", "", "abc"]
      ],
      agents
    );
    expect(res.rows).toEqual([]);
    expect(res.errors).toHaveLength(2);
  });
});
