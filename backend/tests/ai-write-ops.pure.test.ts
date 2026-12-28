import { describe, expect, it } from "vitest";
import { buildAllowedAgentTools } from "../src/modules/ai/ai.agent.tools";
import type { PermissionState } from "../src/modules/ai/ai.guard";
import { getTool } from "../src/modules/ai/ai.registry";
import type { AiActor } from "../src/modules/ai/ai.types";

const operatorActor: AiActor = {
  userId: 5,
  tenantId: 1,
  tenantSlug: "aksit",
  role: "operator",
  authorization: "Bearer test"
};

describe("ai.tools.write.ops", () => {
  it("operator faqat zakaz yaratish ruxsati bilan write.create_order ni ko‘radi, to‘lovni emas", () => {
    const state: PermissionState = {
      unrestricted: false,
      keys: new Set(["assistant.chat.view", "orders.sozdanie.create"])
    };
    const { specs } = buildAllowedAgentTools(state, operatorActor);
    expect(specs.has("write.create_order")).toBe(true);
    expect(specs.has("write.create_payment")).toBe(false);
    expect(specs.has("write.confirm_payment")).toBe(false);
  });

  it("kassir to‘lov yaratish va tasdiqlash ruxsati bilan write.create_payment va write.confirm_payment ni ko‘radi", () => {
    const state: PermissionState = {
      unrestricted: false,
      keys: new Set(["assistant.chat.view", "cash.oplaty_klientov.create", "cash.oplaty_klientov.approve"])
    };
    const { specs } = buildAllowedAgentTools(state, operatorActor);
    expect(specs.has("write.create_payment")).toBe(true);
    expect(specs.has("write.confirm_payment")).toBe(true);
    expect(specs.has("write.create_order")).toBe(false);
  });

  it("write.create_order va write.create_payment preview jadvalini to‘g‘ri quradi", () => {
    const orderTool = getTool("write.create_order")!;
    const p1 = orderTool.preview!({
      client_id: 12,
      warehouse_id: 3,
      items: [{ product_id: 44, qty: 5 }]
    });
    expect(p1.title).toContain("buyurtma");
    expect(p1.rows.some((r) => r[1].includes("#44 × 5"))).toBe(true);

    const payTool = getTool("write.create_payment")!;
    const p2 = payTool.preview!({ client_id: 12, amount: 250000, payment_type: "cash" });
    expect(p2.title).toContain("to‘lov");
    expect(p2.rows.some((r) => r[0] === "Summa")).toBe(true);
  });
});
