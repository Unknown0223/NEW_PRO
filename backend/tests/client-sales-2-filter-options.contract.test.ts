import { describe, expect, it, vi } from "vitest";

const brandRows = [{ id: 1, name: "Brand A" }];
const tagRows = [{ id: 5, name: "VIP" }];
vi.mock("../src/config/database", () => ({
  prisma: {
    tenant: { findUnique: vi.fn(async () => ({ settings: {} })) },
    user: { findMany: vi.fn(async () => []) },
    productCategory: { findMany: vi.fn(async () => []) },
    product: { findMany: vi.fn(async () => []) },
    productCatalogGroup: { findMany: vi.fn(async () => []) },
    productSegment: { findMany: vi.fn(async () => []) },
    productBrand: { findMany: vi.fn(async () => brandRows) },
    clientTag: { findMany: vi.fn(async () => tagRows) },
    $queryRaw: vi.fn(async () => [])
  }
}));

vi.mock("../src/modules/access/access-filter-options-scope", () => ({
  resolveFilterOptionsScope: vi.fn(async () => ({ territoryTerms: null })),
  staffWhereForFilterOptions: vi.fn(() => ({})),
  filterTerritoryRowsByTerms: vi.fn((rows: unknown[]) => rows),
  pruneTerritoryNodesByTerms: vi.fn((nodes: unknown) => nodes)
}));

import { getClientSales2FilterOptions } from "../src/modules/reports/client-sales-2.filters";

describe("client-sales-2 filter options (SD parity)", () => {
  it("returns brands and client_tags as {id,name} arrays", async () => {
    const opts = await getClientSales2FilterOptions(1);
    expect(opts.brands).toEqual([{ id: 1, name: "Brand A" }]);
    expect(opts.client_tags).toEqual([{ id: 5, name: "VIP" }]);
    expect(opts.tags).toEqual(opts.client_tags);
  });
});
