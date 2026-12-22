/** Phase 9 — xavfsizlik: redaction, kill-switch, intent smoke, token, parallel claim. */
import { afterEach, describe, expect, it } from "vitest";
import { ALL_INTENT_NAMES } from "../src/modules/ai/ai.intent";
import { planFromQuestion } from "../src/modules/ai/ai.plan";
import { getTool, ALL_TOOLS } from "../src/modules/ai/ai.registry";
import { applyDataScope } from "../src/modules/ai/ai.guard";
import { AI_CONFIG } from "../src/modules/ai/ai.config";
import { newJti, signToken, tokenBelongsTo, verifyToken } from "../src/modules/ai/ai.token";
import { claimOnce, resetClaimStore } from "../src/modules/ai/ai.store";
import {
  AI_DELETE_REFUSED,
  AI_DISABLED_MESSAGE,
  assistantKillSwitchOn,
  isDestructiveDeleteAsk,
  redactLlmQuestion
} from "../src/modules/ai/ai.security.pure";
import { buildLlmSystemPrompt } from "../src/modules/ai/ai.llm";
import type { AiActor } from "../src/modules/ai/ai.types";

function actor(role: string, userId = 42): AiActor {
  return {
    userId,
    tenantId: 1,
    tenantSlug: "aksit",
    role,
    login: "u",
    authorization: "Bearer test"
  };
}

const INTENT_SMOKE: Record<string, string> = {
  overview: "Umumiy holat: savdo, qarz, kassa",
  "dashboard.stats": "bugungi holat kpi",
  "dashboard.finance": "moliya holati",
  "sales.by_agent": "agentlar bo'yicha savdo",
  "sales.by_product": "top mahsulot",
  "sales.by_client": "mijozlar savdosi",
  "sales.trend": "kunlik savdo dinamika",
  "sales.summary": "shu oy savdo qancha",
  "returns.list": "vozvratlar ro'yxati",
  "orders.detail": "buyurtma #123 tafsilotlari",
  "returns.detail": "qaytarish tafsiloti",
  "consignment.list": "konsignatsiya qarzlari",
  "branch.stats": "filial bo'yicha statistika",
  "reports.visits": "bozori ziyoratlar",
  "tabel.marks": "davomat belgilari shu oy",
  "tabel.list": "tabel shu oy",
  "kpi.plan": "reja bajarilishi",
  "price.matrix": "narx matritsasi",
  "inventory.turnover": "ombor aylanishi",
  "stock.transfer": "ombor transfer shu oy",
  "price.as-of": "narx bo'yicha sana 2026-11-01",
  "finance.receivables": "qarzdorlar ro'yxati",
  "finance.cashflow": "pul oqimi shu oy",
  "finance.pnl": "foyda zarar shu oy",
  "finance.expenses_summary": "rasxod jami shu oy",
  "finance.expenses": "rasxodlar shu oy",
  "finance.cash_desks": "kassalarda qancha pul bor",
  "orders.list": "oxirgi buyurtmalar",
  "payments.list": "oxirgi 7 kun to'lovlar",
  "clients.list": "mijozlar ro'yxati",
  "products.list": "mahsulotlar katalogi",
  "stock.balances": "ombordagi qoldiq",
  "staff.list": "agentlar ro'yxati",
  "tasks.list": "vazifalar ro'yxati",
  "payroll.list": "ish haqi shu oy",
  "help.capabilities": "nima qila olasan",
  "write.set_price": "SKU-001 narxini 150000 qil",
  "write.create_employee": "yangi agent qo'sh: Ism Aziz, login aziz1, parol 12345678",
  "write.update_employee": "xodimni o'zgartir login aziz1",
  "write.create_client": "yangi mijoz qo'sh: MMC",
  "write.update_client": "mijozni o'zgartir MMC",
  "write.create_product": "yangi mahsulot qo'sh: SKU-002 Olma",
  "write.update_settings": "kompaniya nomini Yangi MMC qil",
  "write.create_task": "vazifa ber: skladga tekshir",
  "write.update_product": "mahsulotni yangila SKU-001",
  "write.order_status": "buyurtma holatini tasdiqlandi qil"
};

describe("redactLlmQuestion", () => {
  it("parol, PINFL va JWT ni LLM savolidan olib tashlaydi", () => {
    const raw =
      "yangi agent login aziz1 parol 12345678 pinfl 12345678901234 Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.aaa.bbb";
    const out = redactLlmQuestion(raw);
    expect(out).not.toMatch(/12345678/);
    expect(out).not.toMatch(/12345678901234/);
    expect(out).not.toMatch(/eyJhbGciOi/);
    expect(out.toLowerCase()).toMatch(/parol|password|\[sir\]|yashirin/);
  });

  it("oddiy savdo savolini o‘zgartirmaydi", () => {
    expect(redactLlmQuestion("shu oy savdo qancha")).toBe("shu oy savdo qancha");
  });

  it("parol:qiymat va ruscha пароль ham yashirinadi", () => {
    expect(redactLlmQuestion("login aziz1 parol:12345678")).not.toMatch(/12345678/);
    expect(redactLlmQuestion("новый агент пароль 12345678")).not.toMatch(/12345678/);
  });
});

describe("isDestructiveDeleteAsk", () => {
  it("o‘chirish so‘rovini ushlaydi", () => {
    expect(isDestructiveDeleteAsk("mahsulotni o'chir")).toBe(true);
    expect(isDestructiveDeleteAsk("удалить клиента")).toBe(true);
    expect(isDestructiveDeleteAsk("delete product 10")).toBe(true);
  });

  it("oddiy o‘qishni o‘chirish deb hisoblamaydi", () => {
    expect(isDestructiveDeleteAsk("ombordagi qoldiq")).toBe(false);
    expect(isDestructiveDeleteAsk("xodimni faolsizlantir")).toBe(false);
  });

  it("rad matni o‘zbekcha", () => {
    expect(AI_DELETE_REFUSED).toMatch(/o‘chirish|o'chirish/i);
    expect(AI_DELETE_REFUSED).toMatch(/mumkin emas/i);
  });
});

describe("kill-switch", () => {
  const saved = process.env.AI_ASSISTANT_ENABLED;

  afterEach(() => {
    if (saved === undefined) delete process.env.AI_ASSISTANT_ENABLED;
    else process.env.AI_ASSISTANT_ENABLED = saved;
  });

  it("AI_ASSISTANT_ENABLED=0 → yopiq", () => {
    process.env.AI_ASSISTANT_ENABLED = "0";
    expect(assistantKillSwitchOn()).toBe(true);
    expect(AI_CONFIG.enabled).toBe(false);
    expect(AI_DISABLED_MESSAGE).toMatch(/o‘chirilgan|ochirilgan/i);
  });

  it("default yoqilgan", () => {
    delete process.env.AI_ASSISTANT_ENABLED;
    expect(assistantKillSwitchOn()).toBe(false);
    expect(AI_CONFIG.enabled).toBe(true);
  });
});

describe("AI_CONFIG Phase 9", () => {
  it("confirm limiti 10/min", () => {
    expect(AI_CONFIG.confirmRateMax).toBe(10);
  });

  it("model default yoqilgan", () => {
    expect(AI_CONFIG.modelEnabled).toBe(true);
  });

  it("AI_MODEL_ENABLED=0 → model o‘chiq", () => {
    const saved = process.env.AI_MODEL_ENABLED;
    process.env.AI_MODEL_ENABLED = "0";
    expect(AI_CONFIG.modelEnabled).toBe(false);
    if (saved === undefined) delete process.env.AI_MODEL_ENABLED;
    else process.env.AI_MODEL_ENABLED = saved;
  });
});

describe("applyDataScope — agent", () => {
  it("boshqa agent_id o‘ziga almashtiriladi", () => {
    const out = applyDataScope({ agent_id: 999, from: "2026-12-01" }, actor("agent", 42));
    expect(out.agent_id).toBe(42);
  });
});

describe("token — boshqa tenant / replay", () => {
  it("boshqa tenant tokeni tegishli emas", () => {
    const payload = {
      kind: "confirm" as const,
      jti: newJti(),
      sub: 42,
      tid: 1,
      tool: "write.set_price",
      params: { product_id: 1, price: 1 },
      iat: Date.now(),
      exp: Date.now() + 60_000
    };
    expect(tokenBelongsTo(payload, 42, 2)).toBe(false);
    const token = signToken(payload);
    const verified = verifyToken(token);
    expect(verified.ok).toBe(true);
  });

  it("claimOnce ikkinchi marta rad etadi", async () => {
    resetClaimStore();
    const jti = newJti();
    expect(await claimOnce(jti, 30)).toBe(true);
    expect(await claimOnce(jti, 30)).toBe(false);
  });

  it("50 parallel claimOnce — faqat bittasi o‘tadi", async () => {
    resetClaimStore();
    const jti = newJti();
    const results = await Promise.all(Array.from({ length: 50 }, () => claimOnce(jti, 30)));
    expect(results.filter(Boolean)).toHaveLength(1);
  });
});

describe("registrda DELETE yo‘q", () => {
  it("hech bir tool DELETE emas", () => {
    expect(ALL_TOOLS.every((tool) => tool.method !== "DELETE")).toBe(true);
  });
});

describe("barcha intent smoke — plan faqat registr tool", () => {
  it("katalogdagi har intent uchun namuna bor", () => {
    for (const name of ALL_INTENT_NAMES) {
      expect(INTENT_SMOKE[name], name).toBeTruthy();
    }
    expect(ALL_INTENT_NAMES.length).toBeGreaterThanOrEqual(35);
  });

  it.each(Object.entries(INTENT_SMOKE))("%s → noma’lum tool yo‘q", (intent, question) => {
    const built = planFromQuestion(question);
    expect(built.intent).toBe(intent);
    for (const call of built.plan.calls) {
      expect(getTool(call.tool), call.tool).toBeDefined();
    }
  });
});

describe("LLM prompt", () => {
  it("system prompt JWT yoki parol so‘ramaydi", () => {
    const prompt = buildLlmSystemPrompt(["sales.summary"], "2026-12-19");
    expect(prompt.toLowerCase()).not.toMatch(/password|jwt|pinfl/);
  });
});
