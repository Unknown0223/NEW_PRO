import { describe, expect, it } from "vitest";
import {
  ANDIJON_NAMANGAN_STAFF_TARGETS,
  staffNameMatches,
  staffNameNorm
} from "../scripts/lib/andijon-namangan-staff-roster.data";

describe("andijon-namangan staff roster data", () => {
  it("has unique codes and logins", () => {
    const codes = ANDIJON_NAMANGAN_STAFF_TARGETS.map((t) => t.code);
    const logins = ANDIJON_NAMANGAN_STAFF_TARGETS.map((t) => t.login);
    expect(new Set(codes).size).toBe(codes.length);
    expect(new Set(logins).size).toBe(logins.length);
  });

  it("normalizes apostrophes for matching", () => {
    expect(staffNameNorm("No'monov Javoxir")).toBe("nomonov javoxir");
    expect(staffNameMatches("No'monov Javoxirbek", ["nomonov", "no'monov"])).toBe(true);
    expect(staffNameMatches("Usmonov Raxmatullo", ["abdullayev"])).toBe(false);
  });

  it("keeps Sotvoldiyev brothers distinct", () => {
    const fozil = ANDIJON_NAMANGAN_STAFF_TARGETS.find((t) => t.code === "ANDEX003")!;
    const ismoil = ANDIJON_NAMANGAN_STAFF_TARGETS.find((t) => t.code === "ANDEX004")!;
    expect(staffNameMatches("Sotvoldiyev Foziljon", fozil.nameMatchers)).toBe(true);
    expect(staffNameMatches("Sotvoldiyev Foziljon", ismoil.nameMatchers)).toBe(false);
    expect(staffNameMatches("Sotvoldiyev Ismoiljon", ismoil.nameMatchers)).toBe(true);
  });
});
