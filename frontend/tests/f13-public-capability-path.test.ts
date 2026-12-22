import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { isPublicCapabilityPath } from "../lib/public-capability-path";

describe("F13 public capability pages", () => {
  it("treats face-bridge and res-report as login-redirect exempt", () => {
    expect(isPublicCapabilityPath("/face-bridge/abc")).toBe(true);
    expect(isPublicCapabilityPath("/res-report/v1.token.sig")).toBe(true);
    expect(isPublicCapabilityPath("/login")).toBe(false);
    expect(isPublicCapabilityPath("/dashboard")).toBe(false);
  });

  it("does not refresh or clear the session when a public capability page gets 401", () => {
    const src = readFileSync(join(__dirname, "../lib/api.ts"), "utf8");
    const errorHandler = src.slice(src.indexOf("api.interceptors.response.use"));
    expect(errorHandler).toMatch(
      /isPublicCapabilityPath\(window\.location\.pathname\)[\s\S]{0,120}return Promise\.reject\(error\)/
    );
  });
});
