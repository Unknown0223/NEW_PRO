import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loginRateLimitKey } from "../src/modules/auth/login-rate-limit-key";

const routeSrc = readFileSync(join(__dirname, "../src/modules/auth/auth.route.ts"), "utf8");

describe("login rate limit key", () => {
  it("separates tenants and logins on the same IP", () => {
    expect(loginRateLimitKey("127.0.0.1", { slug: "Test1", login: "Admin" })).toBe(
      "127.0.0.1|test1|admin"
    );
    expect(loginRateLimitKey("127.0.0.1", { slug: "test1", login: "agent" })).toBe(
      "127.0.0.1|test1|agent"
    );
  });

  it("runs after the login body is parsed", () => {
    expect(routeSrc).toContain('hook: "preHandler"');
    expect(routeSrc).toContain("loginRateLimitKey");
    const faceSrc = readFileSync(join(__dirname, "../src/modules/auth/face-login.route.ts"), "utf8");
    expect(faceSrc).toContain('hook: "preHandler"');
  });
});
