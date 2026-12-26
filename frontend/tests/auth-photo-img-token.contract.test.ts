import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const src = readFileSync(
  join(__dirname, "../components/media/auth-photo-img.tsx"),
  "utf8"
);

describe("AuthPhotoImg waits for access token", () => {
  it("reads accessToken and skips API fetch until token exists", () => {
    expect(src).toMatch(/useAuthStore/);
    expect(src).toMatch(/accessToken/);
    expect(src).toMatch(/if \(!accessToken\)/);
  });
});
