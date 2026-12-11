import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  CS2_CLIENT_DEFAULT_HIDDEN_IDS,
  CS2_CLIENT_EXPORT_HEADER_LABELS,
  CS2_CLIENT_TABLE_COLUMN_IDS,
  CLIENT_COLUMNS,
  clientColumnLabel,
  cs2ClientExportRow
} from "@/components/reports/client-sales-2/client-columns";

const SD_VISIBLE_LABELS = [
  "ID",
  "Название",
  "Фирма",
  "Телефон",
  "Адрес",
  "Категория",
  "Сумма",
  "Кол-во",
  "Объем",
  "Агент",
  "Территория"
] as const;

describe("client-sales-2 client columns SD 2.0 contract", () => {
  it("default table column ids match SD visible set plus optional created_at", () => {
    expect(CS2_CLIENT_TABLE_COLUMN_IDS.slice(0, SD_VISIBLE_LABELS.length)).toEqual([
      "client_id",
      "client_name",
      "firm_name",
      "phone",
      "address",
      "category",
      "amount",
      "qty",
      "volume",
      "agent",
      "territory"
    ]);
    expect(CS2_CLIENT_TABLE_COLUMN_IDS).toContain("created_at");
    expect(CS2_CLIENT_DEFAULT_HIDDEN_IDS).toEqual(["created_at"]);
  });

  it("column labels match SalesDoc headings", () => {
    expect(CLIENT_COLUMNS.map((c) => c.label)).toEqual([...SD_VISIBLE_LABELS, "Дата создания"]);
  });

  it("excel export headers match default visible columns", () => {
    expect(CS2_CLIENT_EXPORT_HEADER_LABELS).toEqual([...SD_VISIBLE_LABELS]);
  });

  it("clientColumnLabel resolves ids", () => {
    expect(clientColumnLabel("phone")).toBe("Телефон");
    expect(clientColumnLabel("firm_name")).toBe("Фирма");
    expect(clientColumnLabel("missing")).toBe("missing");
  });

  it("cs2ClientExportRow maps SD columns and dashes empty identity fields", () => {
    const row = cs2ClientExportRow({
      client_id: 7,
      client_name: "Mijoz",
      firm_name: " ",
      phone: "",
      address: "Addr",
      category: "A",
      amount: "100",
      qty: "2",
      volume: "1",
      agent_name: "Agent",
      agent_code: "AG1",
      territory: "T"
    });
    expect(row).toEqual([7, "Mijoz", "—", "—", "Addr", "A", 100, 2, 1, "Agent (AG1)", "T"]);
  });

  it("workspace client Excel uses shared headers and row helper", () => {
    const src = readFileSync(join(__dirname, "../components/reports/client-sales-2/workspace.tsx"), "utf8");
    expect(src).toMatch(/CS2_CLIENT_EXPORT_HEADER_LABELS/);
    expect(src).toMatch(/cs2ClientExportRow/);
    expect(src).not.toMatch(/ID клиента/);
  });
});