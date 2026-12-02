import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Button } from "./button";
import { buttonVariants } from "./button-variants";

describe("Button", () => {
  it("renders accessible label", () => {
    render(<Button type="button">Сохранить</Button>);
    expect(screen.getByRole("button", { name: "Сохранить" })).toBeVisible();
  });

  it("salec variant uses DS action class (Mapping A)", () => {
    render(
      <Button type="button" variant="salec">
        DS CTA
      </Button>
    );
    const btn = screen.getByRole("button", { name: "DS CTA" });
    expect(btn.className).toContain("salec-action-fill");
    expect(buttonVariants({ variant: "default" })).toContain("bg-primary");
    expect(buttonVariants({ variant: "default" })).not.toContain("salec-action-fill");
  });
});
