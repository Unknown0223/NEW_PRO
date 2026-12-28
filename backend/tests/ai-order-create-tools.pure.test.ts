import { describe, expect, it } from "vitest";
import { buildAllowedAgentTools } from "../src/modules/ai/ai.agent.tools";
import type { PermissionState } from "../src/modules/ai/ai.guard";
import { orderCatalogForLlm, orderContextForLlm } from "../src/modules/ai/ai.tools.read.order-create";
import type { AiActor } from "../src/modules/ai/ai.types";

const operator: AiActor = {
  userId: 5,
  tenantId: 1,
  tenantSlug: "aksit",
  role: "operator",
  authorization: "Bearer test"
};

describe("ai.tools.read.order-create", () => {
  it("zakaz yaratish ruxsati bor operator context, katalog va write.create_order ni ko‘radi", () => {
    const state: PermissionState = {
      unrestricted: false,
      keys: new Set(["assistant.chat.view", "orders.sozdanie.create", "clients.klient.view"])
    };
    const { specs } = buildAllowedAgentTools(state, operator);
    expect(specs.has("orders.create_context")).toBe(true);
    expect(specs.has("orders.create_catalog")).toBe(true);
    expect(specs.has("write.create_order")).toBe(true);
    expect(specs.has("clients.list")).toBe(true);
  });

  it("context javobidan faqat ombor, agent va narx turlarini qoldiradi", () => {
    const out = orderContextForLlm({
      clients: [{ id: 1, name: "X" }],
      products: [{ id: 2 }],
      warehouses: [{ id: 7, name: "Asosiy", is_active: true, address: "..." }],
      users: [
        { id: 11, name: "Ali", login: "ali", role: "agent" },
        { id: 12, name: "Op", login: "op", role: "operator" }
      ],
      price_types: ["retail"]
    }) as Record<string, unknown>;
    expect(out).toEqual({
      warehouses: [{ id: 7, name: "Asosiy" }],
      agents: [{ id: 11, name: "Ali", login: "ali" }],
      price_types: ["retail"]
    });
  });

  it("katalogdan bloklanganlarni chiqarib, id/nom/birlikni qoldiradi", () => {
    const out = orderCatalogForLlm({
      products: [
        { id: 1, sku: "A", name: "Olma", unit: "dona", is_blocked: false, prices: [] },
        { id: 2, sku: "B", name: "Nok", unit: "kg", is_blocked: true, prices: [] }
      ]
    }) as { total: number; products: unknown[] };
    expect(out.total).toBe(1);
    expect(out.products).toEqual([{ id: 1, name: "Olma", unit: "dona" }]);
  });
});
