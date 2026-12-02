import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FormField } from "./form-field";

describe("FormField", () => {
  it("links label and shows inline error", () => {
    render(
      <FormField id="login" label="Логин" error="Обязательное поле" required>
        <input id="login" name="login" />
      </FormField>
    );
    expect(screen.getByLabelText(/Логин/)).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Обязательное поле");
  });
});
