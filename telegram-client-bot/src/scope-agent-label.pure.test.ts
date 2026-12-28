import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { scopeAgentLabel } from "./scope-agent-label.pure.js";

describe("scope agent label", () => {
  it("shows name only when a name exists", () => {
    expect(scopeAgentLabel("Ali Valiyev", 4, "AG01")).toBe("Ali Valiyev");
    expect(scopeAgentLabel("  Ali  ", 4, "AG01")).toBe("Ali");
    expect(scopeAgentLabel("", 4, "AG01")).toBe("AG01");
    expect(scopeAgentLabel(null, 4, "")).toBe("4");
  });

  it("scope stats do not append smart code to the name", () => {
    const src = readFileSync(join(__dirname, "handlers-menu.ts"), "utf8");
    expect(src).toMatch(/scopeAgentLabel/);
    expect(src).not.toMatch(/\$\{r\.agent_name \?\? r\.agent_user_id\} \(\$\{r\.agent_smart_code\}\)/);
  });
});
