import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("tenant plugin skips tg-app webhook slug", () => {
  const src = readFileSync(join(__dirname, "../src/plugins/tenant.plugin.ts"), "utf8");

  it("does not treat tg-app as a tenant slug", () => {
    expect(src).toMatch(/seg === "tg-app"/);
    expect(src).toMatch(/path\.startsWith\("\/api\/tg-app\/"\)/);
  });
});
