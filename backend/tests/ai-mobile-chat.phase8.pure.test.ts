/** Phase 8 — mobil chat: agent/supervayzer default chat ruxsati, ekspeditor yo‘q. */
import { describe, expect, it } from "vitest";
import { buildRoleDefaultKeys } from "../src/modules/access/role-permission-presets";

const CHAT = "assistant.chat.view";
const REPORTS = "assistant.reports.view";

describe("Phase 8 default assistant access", () => {
  it("agent defaultida chat va hisobot bor", () => {
    const keys = buildRoleDefaultKeys("agent");
    expect(keys).toContain(CHAT);
    expect(keys).toContain(REPORTS);
  });

  it("supervisor defaultida chat va hisobot bor", () => {
    const keys = buildRoleDefaultKeys("supervisor");
    expect(keys).toContain(CHAT);
    expect(keys).toContain(REPORTS);
  });

  it("expeditor defaultida chat yo‘q", () => {
    const keys = buildRoleDefaultKeys("expeditor");
    expect(keys).not.toContain(CHAT);
    expect(keys.some((k) => k.startsWith("assistant."))).toBe(false);
  });
});
