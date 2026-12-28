import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const frontendRoot = join(__dirname, "..");

describe("F0 activity actor labels", () => {
  it("activity journal prefers actor name over login", () => {
    const text = readFileSync(join(frontendRoot, "components/activity/activity-workspace.tsx"), "utf8");
    expect(text).toMatch(/staffPickerDisplayName/);
    expect(text).not.toMatch(/\{r\.actor_login \?\? \(r\.actor_user_id/);
  });
});
