import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const src = readFileSync(join(__dirname, "../app/(dashboard)/account/page.tsx"), "utf8");

describe("account password tab", () => {
  it("links to the existing change-password page", () => {
    expect(src).toContain('href="/change-password"');
    expect(src).not.toContain("Смена пароля из веб-кабинета будет подключена");
  });
});
