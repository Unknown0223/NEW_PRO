import { describe, expect, it } from "vitest";
import {
  audioEndpoint,
  audioFilename,
  formatAiAnswerForTelegram,
  isStaffAskText,
  speakableAiAnswer,
  sttModelFor,
  telegramVoiceFile
} from "../src/modules/tg-app/tg-ai.pure";
import type { AiAnswer } from "../src/modules/ai/ai.types";

const report: AiAnswer = {
  title: "Bugungi savdo",
  intent: "sales.today",
  summary: ["Bugun 12 ta zakaz", "Jami 4 500 000 so'm"],
  lines: ["Bugun 12 ta zakaz", "Jami 4 500 000 so'm"],
  groups: [],
  actions: [],
  denied: [],
  meta: { tools: ["sales.today"], durationMs: 12, truncated: false }
};

describe("telegram voice report", () => {
  it("reads a staff voice note file id", () => {
    expect(
      telegramVoiceFile({
        voice: { file_id: "voice-1", duration: 3, mime_type: "audio/ogg" }
      })
    ).toEqual({ fileId: "voice-1", mime: "audio/ogg", duration: 3 });
  });

  it("treats leftover staff text as a report question", () => {
    expect(isStaffAskText("Bugun qancha savdo bo'ldi?")).toBe(true);
    expect(isStaffAskText("/start")).toBe(false);
    expect(isStaffAskText("")).toBe(false);
  });

  it("formats a read-only report for Telegram", () => {
    const text = formatAiAnswerForTelegram(report, "uz");
    expect(text).toContain("Bugungi savdo");
    expect(text).toContain("4 500 000");
    expect(text).not.toContain("Tasdiqlash");
  });

  it("refuses a write preview in Telegram", () => {
    const text = formatAiAnswerForTelegram(
      {
        ...report,
        title: "Tasdiqlash",
        actions: [
          {
            kind: "confirm",
            tool: "write.create_task",
            token: "tok",
            title: "Vazifa",
            summary: "Yaratish",
            columns: [],
            rows: [],
            expiresAt: "2026-12-26T10:00:00.000Z"
          }
        ]
      },
      "uz"
    );
    expect(text).toContain("faqat hisobot");
    expect(text).not.toContain("tok");
  });

  it("makes a short spoken answer from the same report", () => {
    expect(speakableAiAnswer(report)).toBe("Bugungi savdo. Bugun 12 ta zakaz. Jami 4 500 000 so'm");
  });

  it("builds STT endpoints from the assistant provider", () => {
    expect(audioEndpoint("https://api.openai.com/v1/", "transcriptions")).toBe(
      "https://api.openai.com/v1/audio/transcriptions"
    );
    expect(audioFilename("audio/ogg")).toBe("voice.ogg");
    expect(sttModelFor("https://api.groq.com/openai/v1")).toBe("whisper-large-v3");
  });
});
