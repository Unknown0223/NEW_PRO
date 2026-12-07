import { describe, expect, it } from "vitest";
import {
  boundFilialTerritory,
  filialKeyFromOblast
} from "../scripts/lib/salesdoc-filial-territory.pure";

describe("boundFilialTerritory", () => {
  it("keeps a Namangan district on Namangan", () => {
    expect(boundFilialTerritory("namangan", "YANGIQORGON")).toBe("YANGIQORGON");
    expect(boundFilialTerritory("namangan", "UCHQORGON")).toBe("UCHQORG`ON");
  });

  it("drops another filial district", () => {
    expect(boundFilialTerritory("namangan", "QOQON SHAXAR")).toBeNull();
    expect(boundFilialTerritory("namangan", "ASAKA")).toBeNull();
    expect(boundFilialTerritory("namangan", "FARGONA SHAHAR")).toBeNull();
    expect(boundFilialTerritory("andijon", "NAMANGAN SHAHAR")).toBeNull();
    expect(boundFilialTerritory("qoqon", "YANGIQORGON")).toBeNull();
  });

  it("keeps Qoqon and Andijon names on their own filial", () => {
    expect(boundFilialTerritory("qoqon", "QOQON SHAXAR")).toBe("QOQON SHAXAR");
    expect(boundFilialTerritory("qoqon", "YANGIQURGON")).toBe("YANGIQURGON");
    expect(boundFilialTerritory("andijon", "XO`JABOD")).toBe("XO`JABOD");
  });

  it("drops empty and generic city labels and keeps an unknown local name", () => {
    expect(boundFilialTerritory("namangan", "")).toBeNull();
    expect(boundFilialTerritory("namangan", "Город")).toBeNull();
    expect(boundFilialTerritory("namangan", "Qishloq 5")).toBe("Qishloq 5");
  });
});

describe("filialKeyFromOblast", () => {
  it("reads the three filial oblast names", () => {
    expect(filialKeyFromOblast("NAMANGAN VILOYATI")).toBe("namangan");
    expect(filialKeyFromOblast("ANDIJON VILOYATI")).toBe("andijon");
    expect(filialKeyFromOblast("QOQON SHAXAR")).toBe("qoqon");
  });
});
