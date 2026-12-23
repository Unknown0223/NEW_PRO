import { describe, expect, it } from "vitest";
import {
  buildAllowedAgentTools,
  decodeToolName,
  encodeToolName,
  summarizeToolResultForLlm
} from "../src/modules/ai/ai.agent.tools";
import type { PermissionState } from "../src/modules/ai/ai.guard";
import type { AiActor } from "../src/modules/ai/ai.types";

const adminActor: AiActor = {
  userId: 1,
  tenantId: 1,
  tenantSlug: "aksit",
  role: "admin",
  authorization: "Bearer test"
};

const agentActor: AiActor = {
  userId: 7,
  tenantId: 1,
  tenantSlug: "aksit",
  role: "agent",
  authorization: "Bearer test"
};

describe("ai.agent.tools pure", () => {
  it("tool nomini kodlaydi va qaytaradi", () => {
    expect(encodeToolName("sales.summary")).toBe("sales__summary");
    expect(decodeToolName("sales__summary")).toBe("sales.summary");
    expect(decodeToolName(encodeToolName("write.set_price"))).toBe("write.set_price");
  });

  it("admin uchun read va write tool’larni OpenAI schema bilan beradi", () => {
    const state: PermissionState = { unrestricted: true, keys: new Set() };
    const { specs, definitions } = buildAllowedAgentTools(state, adminActor);
    expect(specs.has("sales.summary")).toBe(true);
    expect(specs.has("write.set_price")).toBe(true);
    const setPrice = definitions.find((d) => d.function.name === "write__set_price");
    expect(setPrice).toBeDefined();
    expect(setPrice?.function.parameters.type).toBe("object");
    expect(setPrice?.function.description).toContain("YOZISH");
  });

  it("ruxsatsiz foydalanuvchiga write tool’lar va ruxsatsiz read tool’lar ko‘rsatilmaydi", () => {
    const state: PermissionState = {
      unrestricted: false,
      keys: new Set(["assistant.chat.view", "orders.zakaz.view"])
    };
    const { specs } = buildAllowedAgentTools(state, agentActor);
    expect(specs.has("write.set_price")).toBe(false);
    expect(specs.has("write.create_employee")).toBe(false);
    expect(specs.has("finance.pnl")).toBe(false);
  });

  it("katta massivni 30 qatorgacha qisqartiradi va maxChars dan oshirmaydi", () => {
    const big = Array.from({ length: 100 }, (_, i) => ({ id: i, name: `Client ${i}` }));
    const out = summarizeToolResultForLlm(big, 30, 6000);
    expect(out.length).toBeLessThanOrEqual(6000);
    expect(out).toContain('"total":100');
    expect(out).toContain('"truncated":true');
  });
});
