import { describe, expect, it } from "vitest";
import { formatUserNameLogin } from "@/lib/format-user-name-login";

describe("formatUserNameLogin", () => {
  it("ism bor bo‘lsa faqat ism, login qavs ichida chiqmaydi", () => {
    expect(formatUserNameLogin("Matyakubova Zulfiya", "s541522")).toBe("Matyakubova Zulfiya");
  });

  it("faqat login yoki faqat ism", () => {
    expect(formatUserNameLogin(null, "s541522")).toBe("s541522");
    expect(formatUserNameLogin("Ada", "")).toBe("Ada");
  });
});
