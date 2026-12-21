import { describe, expect, it } from "vitest";
import { tgChatNeedsTenantReset } from "../src/modules/tg-app/tg-chat-tenant.pure";

describe("tg chat tenant rebinding", () => {
  it("keeps chat state when the stored tenant matches the bot tenant", () => {
    expect(tgChatNeedsTenantReset(7, 7)).toBe(false);
  });

  it("resets chat state when the stored tenant differs from the bot tenant", () => {
    expect(tgChatNeedsTenantReset(7, 9)).toBe(true);
    expect(tgChatNeedsTenantReset(0, 1)).toBe(true);
  });
});
