import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(__dirname, "..");

/**
 * Pro foto sahifa JWT Bearer bilan content olishi kerak.
 * Oddiy <img src="/api/..."> Authorization yubormaydi → «Фото недоступно».
 */
describe("supervisor photo pro auth images", () => {
  it("grid and lightbox load API photos via AuthPhotoImg (not bare img src)", () => {
    const grid = readFileSync(
      join(root, "components/dashboard/supervisor/pro/supervisor-photo-pro-grid.tsx"),
      "utf8"
    );
    const lightbox = readFileSync(
      join(root, "components/dashboard/supervisor/pro/supervisor-photo-pro-lightbox.tsx"),
      "utf8"
    );
    expect(grid).toMatch(/AuthPhotoImg/);
    expect(lightbox).toMatch(/AuthPhotoImg/);
    expect(grid).not.toMatch(/<img[\s\S]*?src=\{photo\.imageUrl\}/);
    expect(lightbox).not.toMatch(/<img[\s\S]*?src=\{active\.imageUrl\}/);
  });
});
