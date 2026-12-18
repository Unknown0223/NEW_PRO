/** Pure — provider xato xabarlari (API key / ulanish yaxshilash). */
import { describe, expect, it } from "vitest";
import { friendlyProviderError } from "../src/modules/ai/ai.llm";

describe("friendlyProviderError", () => {
  it("401 → API key haqida aniq xabar", () => {
    const msg = friendlyProviderError(401);
    expect(msg).toMatch(/401/);
    expect(msg).toMatch(/API key/i);
    expect(msg).toMatch(/tekshir/i);
  });

  it("403 → ruxsat yo‘q", () => {
    expect(friendlyProviderError(403)).toMatch(/ruxsat/i);
  });

  it("404 → Base URL / model nomi haqida", () => {
    const msg = friendlyProviderError(404, "model_not_found");
    expect(msg).toMatch(/404/);
    expect(msg).toMatch(/Base URL/);
    expect(msg).toMatch(/model_not_found/);
  });

  it("429 → limit va kutish maslahati", () => {
    const msg = friendlyProviderError(429);
    expect(msg).toMatch(/429/);
    expect(msg).toMatch(/limit/i);
  });

  it("5xx → vaqtincha xatolik, avtomatik failover", () => {
    for (const status of [500, 502, 503, 504]) {
      const msg = friendlyProviderError(status);
      expect(msg).toMatch(String(status));
      expect(msg).toMatch(/provayder/i);
    }
  });

  it("402 → balans", () => {
    expect(friendlyProviderError(402)).toMatch(/balans/i);
  });

  it("noma’lum status → HTTP kod saqlanadi", () => {
    expect(friendlyProviderError(418)).toMatch(/HTTP 418/);
  });

  it("snippet qo‘shiladi (faqat qisqa)", () => {
    const msg = friendlyProviderError(500, "x".repeat(500));
    expect(msg.length).toBeLessThan(300);
    expect(msg).toContain("Tafsilot");
  });
});
