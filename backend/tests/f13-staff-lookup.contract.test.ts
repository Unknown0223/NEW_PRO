import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const src = readFileSync(
  join(__dirname, "../src/modules/telegram-bot/telegram-bot.staff.service.ts"),
  "utf8"
);

describe("F13 telegram staff register stays in the requested tenant", () => {
  it("does not fall back to an unscoped user lookup after a slug miss", () => {
    expect(src).toMatch(/tenant: \{ slug: resolveTenantSlugAlias\(tenantSlug\) \}/);
    expect(src).not.toMatch(/if \(scoped\) return scoped;\s*return prisma\.user\.findFirst\(\{\s*where: identFilter/s);
  });
});
