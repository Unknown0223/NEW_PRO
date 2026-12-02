import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PageHeader } from "./page-header";

describe("PageHeader", () => {
  it("exposes heading id and optional description/actions", () => {
    render(
      <PageHeader
        headingId="sample-title"
        title="Кассы"
        description="Список касс"
        actions={<button type="button">Действие</button>}
      />
    );
    expect(screen.getByRole("heading", { level: 1, name: "Кассы" })).toHaveAttribute(
      "id",
      "sample-title"
    );
    expect(screen.getByText("Список касс")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Действие" })).toBeInTheDocument();
  });
});
