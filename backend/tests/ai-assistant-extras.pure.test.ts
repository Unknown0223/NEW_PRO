/**
 * AI Assistant — til aniqlash, ovozli tasdiqlash, dostup/bonus/vazifa planlari
 * va javob havolalari (pure testlar).
 */
import { describe, expect, it } from "vitest";
import {
  confirmPrompt,
  canceledSpeech,
  detectTextLanguage,
  isCancelPhrase,
  isConfirmPhrase,
  langFromLocale,
  voiceLocale
} from "../src/modules/ai/ai.language";
import { detectVoiceControl, normalizeVoiceCommand } from "../src/modules/ai/ai.voice";
import { planFromQuestion } from "../src/modules/ai/ai.plan";
import { enrichAnswer } from "../src/modules/ai/ai.enrich";
import { linksForTools } from "../src/modules/ai/ai.links";
import { WRITE_TOOLS } from "../src/modules/ai/ai.tools.write";
import { WRITE_TOOLS_ACCESS } from "../src/modules/ai/ai.tools.write.access";
import { READ_TOOLS_ACCESS } from "../src/modules/ai/ai.tools.read.access";
import type { AiAnswer } from "../src/modules/ai/ai.types";

const TODAY = "2026-12-21";

function baseAnswer(overrides: Partial<AiAnswer> = {}): AiAnswer {
  return {
    title: "Savdo yakuni",
    intent: "sales.summary",
    summary: ["4 500 000 so‘m savdo"],
    lines: ["4 500 000 so‘m savdo"],
    groups: [],
    actions: [],
    denied: [],
    meta: { tools: ["sales.summary"], durationMs: 10, truncated: false },
    ...overrides
  };
}

describe("til aniqlash", () => {
  it("o‘zbekcha lotin matn", () => {
    expect(detectTextLanguage("Bugun savdo qancha bo‘ldi?")).toBe("uz");
    expect(detectTextLanguage("Qarzdorlar ro‘yxatini Excelda ber")).toBe("uz");
  });

  it("ruscha matn (kirill va lotin translit)", () => {
    expect(detectTextLanguage("Сколько продаж сегодня?")).toBe("ru");
    expect(detectTextLanguage("покажи список клиентов")).toBe("ru");
  });

  it("inglizcha matn", () => {
    expect(detectTextLanguage("show today sales report")).toBe("en");
    expect(detectTextLanguage("please confirm the task")).toBe("en");
  });

  it("o‘zbekcha kirillcha `ў/қ` bilan o‘zbekcha qoladi", () => {
    expect(detectTextLanguage("Бугун савдо қанча?").toLowerCase()).toBe("uz");
    expect(detectTextLanguage("Қарздорлар рўйхати")).toBe("uz");
  });

  it("bo‘sh matn — standart o‘zbek", () => {
    expect(detectTextLanguage("")).toBe("uz");
  });

  it("locale ↔ til kodi", () => {
    expect(voiceLocale("ru")).toBe("ru-RU");
    expect(voiceLocale("en")).toBe("en-US");
    expect(voiceLocale("uz")).toBe("uz-UZ");
    expect(langFromLocale("ru-RU")).toBe("ru");
    expect(langFromLocale("en-US")).toBe("en");
    expect(langFromLocale(undefined)).toBe("uz");
  });
});

describe("ovozli tasdiqlash", () => {
  it("tasdiqlash iboralari uch tilda", () => {
    for (const phrase of [
      "tasdiqlayman",
      "ha",
      "mayli",
      "подтверждаю",
      "да",
      "yes",
      "confirm",
      "ok"
    ]) {
      expect(isConfirmPhrase(phrase)).toBe(true);
    }
    expect(isConfirmPhrase("savdo qancha")).toBe(false);
  });

  it("bekor qilish iboralari", () => {
    for (const phrase of ["yo‘q", "bekor qil", "kerak emas", "нет", "отмена", "no", "cancel"]) {
      expect(isCancelPhrase(phrase)).toBe(true);
    }
  });

  it("boshqaruv: confirm / cancel / stop", () => {
    expect(detectVoiceControl("tasdiqlayman")).toBe("confirm");
    expect(detectVoiceControl("Подтверждаю")).toBe("confirm");
    expect(detectVoiceControl("yes")).toBe("confirm");
    expect(detectVoiceControl("yo'q")).toBe("cancel");
    expect(detectVoiceControl("to'xta")).toBe("stop");
    expect(detectVoiceControl("repeat")).toBe("repeat");
  });

  it("to‘liq oqim: wake + tasdiqlash", () => {
    const result = normalizeVoiceCommand("Salec, tasdiqlayman");
    expect(result.wakeWord).toBe("salec");
    expect(result.control).toBe("confirm");
  });

  it("tasdiqlash matni so‘rov tilida", () => {
    expect(confirmPrompt("uz")).toContain("tasdiqlayman");
    expect(confirmPrompt("ru")).toContain("подтверждаю");
    expect(confirmPrompt("en")).toContain("confirm");
    expect(canceledSpeech("ru")).toContain("отменено");
  });
});

describe("dostup / bonus / vazifa planlari", () => {
  it("«Dostup ro‘yxati» → access.users", () => {
    const built = planFromQuestion("Dostup ro‘yxati", TODAY);
    expect(built.intent).toBe("access.users");
    expect(built.plan.calls[0]?.tool).toBe("access.users");
  });

  it("«Bonus qoidalari» → bonus.rules", () => {
    const built = planFromQuestion("Bonus qoidalari", TODAY);
    expect(built.intent).toBe("bonus.rules");
    expect(built.plan.calls[0]?.tool).toBe("bonus.rules");
  });

  it("«Bonus 5 qoidasini o‘chir» → write.delete_bonus_rule + id", () => {
    const built = planFromQuestion("Bonus 5 qoidasini o'chir", TODAY);
    expect(built.intent).toBe("write.delete_bonus_rule");
    expect(built.plan.calls[0]?.tool).toBe("write.delete_bonus_rule");
    expect(built.plan.calls[0]?.params.bonus_rule_id).toBe(5);
    expect(built.plan.missing).toEqual([]);
  });

  it("«Vazifa 12 ni bekor qil» → write.cancel_task", () => {
    const built = planFromQuestion("Vazifa 12 ni bekor qil", TODAY);
    expect(built.intent).toBe("write.cancel_task");
    expect(built.plan.calls[0]?.tool).toBe("write.cancel_task");
    expect(built.plan.calls[0]?.params.task_id).toBe(12);
    expect(built.plan.missing).toEqual([]);
  });

  it("«Azizga ruxsat ber settings.tovar.view» → write.update_access", () => {
    const built = planFromQuestion("Azizga ruxsat: settings.tovar.view ber", TODAY);
    expect(built.intent).toBe("write.update_access");
    expect(built.plan.calls[0]?.tool).toBe("write.update_access");
    expect(built.plan.calls[0]?.params.permissions).toEqual(["settings.tovar.view"]);
    expect(built.plan.resolve?.kind).toBe("staff");
  });

  it("ruxsat berilmagan bo‘lsa — aniqlashtirish", () => {
    const built = planFromQuestion("Azizga ruxsat ber", TODAY);
    expect(built.intent).toBe("write.update_access");
    expect(built.plan.missing.length).toBeGreaterThan(0);
  });
});

describe("javob boyitish (til + havolalar)", () => {
  it("ruscha savolga ruscha ovozli matn", () => {
    const answer = enrichAnswer({ answer: baseAnswer(), question: "Сколько продаж сегодня?" });
    expect(answer.lang).toBe("ru");
    expect(answer.speech && answer.speech.length).toBeGreaterThan(0);
  });

  it("o‘zbekcha savolga o‘zbekcha javob", () => {
    const answer = enrichAnswer({ answer: baseAnswer(), question: "Bugun savdo qancha?" });
    expect(answer.lang).toBe("uz");
  });

  it("ovozli meta tilni majburan belgilaydi", () => {
    const answer = enrichAnswer({
      answer: baseAnswer(),
      question: "bugun savdo",
      voice: { transcript: "bugun savdo", normalized: "bugun savdo", lang: "en-US", langCode: "en" }
    });
    expect(answer.lang).toBe("en");
    expect(answer.voice?.langCode).toBe("en");
  });

  it("tasdiqlash kutilayotgan bo‘lsa ovozli matn «tasdiqlayman» deb aytadi", () => {
    const answer = enrichAnswer({
      answer: baseAnswer({
        title: "Yangi vazifa",
        actions: [
          {
            kind: "confirm",
            tool: "write.create_task",
            token: "t",
            title: "Yangi vazifa",
            summary: "",
            columns: [],
            rows: [],
            expiresAt: "2026-12-21T10:00:00.000Z"
          }
        ],
        meta: { tools: ["write.create_task"], durationMs: 5, truncated: false }
      }),
      question: "vazifa ber"
    });
    expect(answer.speech).toContain("tasdiqlayman");
  });

  it("vazifa javobiga sahifa havolasi qo‘shiladi", () => {
    const answer = enrichAnswer({
      answer: baseAnswer({
        meta: { tools: ["write.create_task"], durationMs: 1, truncated: false }
      })
    });
    expect(answer.links?.[0]?.href).toBe("/reports/tasks");
  });

  it("linksForTools dublikatlarni olib tashlaydi", () => {
    const links = linksForTools(["tasks.list", "write.create_task", "access.users"]);
    expect(links.map((link) => link.href)).toEqual(["/reports/tasks", "/access"]);
  });
});

describe("tool katalogi", () => {
  const writes = [...WRITE_TOOLS, ...WRITE_TOOLS_ACCESS];
  const all = [...writes, ...READ_TOOLS_ACCESS];

  it("yangi tool’lar katalogda bor", () => {
    const ids = all.map((tool) => tool.id);
    for (const id of [
      "access.users",
      "bonus.rules",
      "write.update_access",
      "write.bonus_rule_active",
      "write.delete_bonus_rule",
      "write.cancel_task"
    ]) {
      expect(ids, id).toContain(id);
    }
  });

  it("har bir yozish tool’ida preview bor", () => {
    expect(writes.length).toBeGreaterThanOrEqual(14);
    for (const tool of writes) {
      expect(Boolean(tool.preview), tool.id).toBe(true);
    }
  });

  it("o‘chirish faqat bonus qoidasi uchun (soft-delete)", () => {
    const deletes = all.filter((tool) => tool.method === "DELETE");
    expect(deletes.map((tool) => tool.id)).toEqual(["write.delete_bonus_rule"]);
  });
});
