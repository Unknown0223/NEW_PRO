import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { TEST1_SEED_CASH_DESK_NAMES } from "../prisma/seed/ensure-test1-cash-desks";

const backendRoot = join(__dirname, "..");

function src(rel: string) {
  return readFileSync(join(backendRoot, rel), "utf8");
}

describe("test1 cash desk seed fixture", () => {
  it("names two seed desks for work-slots multi bind", () => {
    expect(TEST1_SEED_CASH_DESK_NAMES).toHaveLength(2);
  });

  it("seed-test1 and db-global-setup ensure test1 desks only", () => {
    expect(src("prisma/seed/seed-test1.ts")).toMatch(/ensureTest1CashDesks\(prisma, test1\.id\)/);
    expect(src("tests/db-global-setup.ts")).toMatch(/ensureTest1CashDesks\(prisma, tenant\.id\)/);
    expect(src("tests/db-global-setup.ts")).toMatch(/slug: "test1"/);
    expect(src("prisma/seed.ts")).not.toMatch(/ensureTest1CashDesks/);
    expect(src("prisma/seed/seed-demo.ts")).not.toMatch(/ensureTest1CashDesks/);
  });
});
