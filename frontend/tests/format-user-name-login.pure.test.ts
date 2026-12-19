import { describe, expect, it } from "vitest";
import { formatUserNameLogin } from "@/lib/format-user-name-login";

describe("formatUserNameLogin", () => {
  it("ism va login — Ism (login)", () => {
    expect(formatUserNameLogin("Matyakubova Zulfiya", "s541522")).toBe(
      "Matyakubova Zulfiya (s541522)"
    );
  });

  it("faqat login yoki faqat ism", () => {
    expect(formatUserNameLogin(null, "s541522")).toBe("s541522");
    expect(formatUserNameLogin("Ada", "")).toBe("Ada");
  });
});
