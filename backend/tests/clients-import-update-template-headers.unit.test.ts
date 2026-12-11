import { describe, expect, it } from "vitest";
import {
  mapHeaderCellsToImportColIndex,
  scoreImportHeaderMap
} from "../src/modules/clients/clients.import.keys";
import { lalakuClientUpdateBaseFieldHeaders } from "../src/modules/clients/clients.import.templates";
import { buildColIndexFromHeaderRow } from "../src/modules/clients/clients.import.runtime";

describe("client update Excel 3-row SD headers", () => {
  it("exposes Lalaku base field headers matching SD row 3", () => {
    const h = lalakuClientUpdateBaseFieldHeaders();
    expect(h[0]).toBe("ИД");
    expect(h[1]).toBe("Наименование");
    expect(h).toContain("Активный");
    expect(h).toContain("Код");
    expect(h).not.toContain("Агент");
  });

  it("maps repeating bare Агент / Агент день / Экспедитор to slots", () => {
    const headers = [
      "ИД",
      "Наименование",
      "Агент",
      "Агент день",
      "Экспедитор",
      "Агент",
      "Агент день",
      "Доставщик"
    ];
    const map = mapHeaderCellsToImportColIndex(headers);
    expect(map.client_db_id).toBe(0);
    expect(map.name).toBe(1);
    expect(map.import_agent_1).toBe(2);
    expect(map.import_agent_1_days).toBe(3);
    expect(map.import_expeditor_1).toBe(4);
    expect(map.import_agent_2).toBe(5);
    expect(map.import_agent_2_days).toBe(6);
    expect(map.import_expeditor_2).toBe(7);
  });

  it("scores field header row above section title «Клиент»", () => {
    const section = buildColIndexFromHeaderRow(["Клиент", null, "Направление торговли"]);
    const fields = buildColIndexFromHeaderRow([
      "ИД",
      "Наименование",
      "Адрес",
      "Агент",
      "Агент день",
      "Экспедитор"
    ]);
    expect(section).not.toBeNull();
    expect(fields).not.toBeNull();
    expect(scoreImportHeaderMap(fields!)).toBeGreaterThan(scoreImportHeaderMap(section!));
  });
});
