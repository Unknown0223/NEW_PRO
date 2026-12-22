import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ForbiddenState } from "./forbidden-state";
import { EmptyState } from "@/components/ui/empty-state";

describe("ForbiddenState vs EmptyState", () => {
  it("marks forbidden distinctly from empty", () => {
    const { rerender } = render(<ForbiddenState />);
    expect(screen.getByRole("status")).toHaveAttribute("data-state", "forbidden");
    expect(screen.getByText("Нет доступа")).toBeInTheDocument();

    rerender(<EmptyState title="Нет данных" />);
    expect(screen.getByRole("status")).not.toHaveAttribute("data-state", "forbidden");
    expect(screen.getByText("Нет данных")).toBeInTheDocument();
  });
});
