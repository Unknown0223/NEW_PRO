import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SkipToMain, SALEC_MAIN_ID } from "./skip-to-main";

describe("SkipToMain", () => {
  it("targets the main landmark id", () => {
    render(<SkipToMain />);
    const link = screen.getByRole("link", { name: "Перейти к основному содержимому" });
    expect(link).toHaveAttribute("href", `#${SALEC_MAIN_ID}`);
    expect(link).toHaveAttribute("data-slot", "skip-to-main");
  });
});
