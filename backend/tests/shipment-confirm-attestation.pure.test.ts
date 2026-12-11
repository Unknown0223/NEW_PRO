import { describe, expect, it } from "vitest";
import {
  assertShipmentConfirmAttestation,
  assertShipmentConfirmPhotoKeyOwned,
  normalizeShipmentConfirmPhotoKey
} from "../src/modules/mobile/shipment-confirm-attestation.pure";

describe("assertShipmentConfirmAttestation", () => {
  it("passes when nothing required", () => {
    expect(() =>
      assertShipmentConfirmAttestation({
        fingerprintRequired: false,
        photoRequired: false,
        biometricConfirmed: false,
        photoKey: null
      })
    ).not.toThrow();
  });

  it("requires biometric when fingerprint flag on", () => {
    expect(() =>
      assertShipmentConfirmAttestation({
        fingerprintRequired: true,
        photoRequired: false,
        biometricConfirmed: false,
        photoKey: null
      })
    ).toThrow("BIOMETRIC_REQUIRED");
  });

  it("requires photo key when photo flag on", () => {
    expect(() =>
      assertShipmentConfirmAttestation({
        fingerprintRequired: false,
        photoRequired: true,
        biometricConfirmed: true,
        photoKey: "  "
      })
    ).toThrow("PHOTO_REQUIRED");
  });

  it("passes when both required and provided", () => {
    expect(() =>
      assertShipmentConfirmAttestation({
        fingerprintRequired: true,
        photoRequired: true,
        biometricConfirmed: true,
        photoKey: "tenants/1/shipment-confirm/x.jpg"
      })
    ).not.toThrow();
  });
});

describe("normalizeShipmentConfirmPhotoKey", () => {
  it("trims and returns null for empty", () => {
    expect(normalizeShipmentConfirmPhotoKey("  ")).toBeNull();
    expect(normalizeShipmentConfirmPhotoKey(null)).toBeNull();
  });
});

describe("assertShipmentConfirmPhotoKeyOwned", () => {
  it("accepts tenant shipment-confirm prefix", () => {
    expect(() =>
      assertShipmentConfirmPhotoKeyOwned(3, "tenants/3/shipment-confirm/doc/a.jpg")
    ).not.toThrow();
  });

  it("rejects foreign or traversal keys", () => {
    expect(() =>
      assertShipmentConfirmPhotoKeyOwned(3, "tenants/9/shipment-confirm/x.jpg")
    ).toThrow("PHOTO_KEY_INVALID");
    expect(() =>
      assertShipmentConfirmPhotoKeyOwned(3, "tenants/3/shipment-confirm/../secrets")
    ).toThrow("PHOTO_KEY_INVALID");
  });
});
