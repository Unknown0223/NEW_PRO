import { describe, expect, it } from "vitest";
import { staffCreateBlockedWithoutFace } from "../src/modules/staff/staff-face-enrollment.pure";

describe("staffCreateBlockedWithoutFace", () => {
  it("allows create when enrollment is not required", () => {
    expect(
      staffCreateBlockedWithoutFace({ requireEnrollment: false, faceImageBase64: null })
    ).toBe(false);
  });

  it("blocks create when enrollment is required and face is missing", () => {
    expect(
      staffCreateBlockedWithoutFace({ requireEnrollment: true, faceImageBase64: "" })
    ).toBe(true);
    expect(
      staffCreateBlockedWithoutFace({ requireEnrollment: true, faceImageBase64: null })
    ).toBe(true);
  });

  it("allows create when enrollment is required and a face image is present", () => {
    expect(
      staffCreateBlockedWithoutFace({
        requireEnrollment: true,
        faceImageBase64: "a".repeat(32)
      })
    ).toBe(false);
  });
});
