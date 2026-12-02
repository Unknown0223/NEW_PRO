import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DataTableSurface } from "./data-table";
import { PivotSavedChromeFeedback } from "./pivot-toolbar";
import {
  PIVOT_SAVED_CHROME_BACKLOG,
  PIVOT_SAVED_CHROME_MIGRATED
} from "./data-surfaces-backlog";

describe("DataTableSurface", () => {
  it("keeps empty and forbidden distinct", () => {
    const { rerender } = render(
      <DataTableSurface empty emptyTitle="Пусто" table={<div>table</div>} />
    );
    expect(screen.getByText("Пусто")).toBeInTheDocument();
    expect(screen.queryByText("Нет доступа")).not.toBeInTheDocument();

    rerender(
      <DataTableSurface forbidden table={<div>table</div>} />
    );
    expect(screen.getByRole("status")).toHaveAttribute("data-state", "forbidden");
  });
});

describe("PivotSavedChromeFeedback", () => {
  it("shows notice text", () => {
    render(<PivotSavedChromeFeedback notice="Сохранено" list={null} />);
    expect(screen.getByText("Сохранено")).toBeInTheDocument();
  });
});

describe("pivot chrome backlog", () => {
  it("lists migrated samples and backlog separately", () => {
    expect(PIVOT_SAVED_CHROME_MIGRATED.length).toBeGreaterThanOrEqual(5);
    expect(PIVOT_SAVED_CHROME_BACKLOG.length).toBeGreaterThan(8);
    for (const m of PIVOT_SAVED_CHROME_MIGRATED) {
      expect(PIVOT_SAVED_CHROME_BACKLOG).not.toContain(m);
    }
  });
});
