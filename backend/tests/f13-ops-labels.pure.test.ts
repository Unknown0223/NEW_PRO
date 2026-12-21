import { describe, expect, it } from "vitest";
import { lowStockProductLabel } from "../src/lib/low-stock-label.pure";
import { transferPdfActorLabel } from "../src/modules/stock/warehouse-transfers-pdf.pure";

describe("F13 LBL-16 user-visible names", () => {
  it("low-stock notification uses product name without SKU", () => {
    expect(lowStockProductLabel("Cola 1L", "SKU-9", 12)).toBe("Cola 1L");
    expect(lowStockProductLabel("  Fanta  ", "SKU-9", 12)).toBe("Fanta");
    expect(lowStockProductLabel("", "SKU-9", 12)).toBe("SKU-9");
    expect(lowStockProductLabel(null, "", 12)).toBe("Товар #12");
  });

  it("transfer PDF actor uses name, login only when name is missing", () => {
    expect(transferPdfActorLabel("Ali Valiyev", "ali", 4)).toBe("Ali Valiyev");
    expect(transferPdfActorLabel("  Ali  ", "ali", 4)).toBe("Ali");
    expect(transferPdfActorLabel(null, "ali", 4)).toBe("ali");
    expect(transferPdfActorLabel("", "", 4)).toBe("#4");
    expect(transferPdfActorLabel(null, null, null)).toBe("—");
  });
});
