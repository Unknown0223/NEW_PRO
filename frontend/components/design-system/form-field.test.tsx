import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { FormField } from "./form-field";

afterEach(() => {
  cleanup();
});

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

  it("wires aria-describedby and aria-invalid onto the control", () => {
    const { container } = render(
      <FormField id="email" label="Email" error="Некорректный email" hint="name@firma.uz">
        <input name="email" />
      </FormField>
    );
    const root = within(container);
    const input = root.getByLabelText(/Email/);
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAttribute("aria-describedby", "email-error");
    expect(root.getByRole("alert")).toHaveAttribute("id", "email-error");
  });
});
