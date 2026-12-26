import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const here = dirname(fileURLToPath(import.meta.url));

describe("expeditor reports payment table name", () => {
  it("expeditor-visits uses client_payments (Payment @@map), not payments", () => {
    const src = readFileSync(
      join(here, "../src/modules/reports/expeditor-visits-report.report.ts"),
      "utf8"
    );
    expect(src).toMatch(/FROM\s+client_payments\s+p/);
    expect(src).not.toMatch(/FROM\s+payments\s+p/);
  });

  it("expeditor-share uses client_payments", () => {
    const src = readFileSync(
      join(here, "../src/modules/reports/expeditor-share-report.report.ts"),
      "utf8"
    );
    expect(src).toMatch(/FROM\s+client_payments\s+p/);
    expect(src).not.toMatch(/FROM\s+payments\s+p/);
  });
});
