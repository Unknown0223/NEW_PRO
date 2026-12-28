/**
 * Otgruzka nakladnoyini tasdiqlash — Face ID / foto talablari (config + so‘rov tanasi).
 */

export type ShipmentConfirmAttestationInput = {
  fingerprintRequired: boolean;
  photoRequired: boolean;
  biometricConfirmed: boolean;
  photoKey: string | null | undefined;
};

export type ShipmentConfirmAttestationError = "BIOMETRIC_REQUIRED" | "PHOTO_REQUIRED";

export function assertShipmentConfirmAttestation(
  input: ShipmentConfirmAttestationInput
): void {
  if (input.fingerprintRequired && !input.biometricConfirmed) {
    throw new Error("BIOMETRIC_REQUIRED");
  }
  const key = (input.photoKey ?? "").trim();
  if (input.photoRequired && !key) {
    throw new Error("PHOTO_REQUIRED");
  }
}

export function normalizeShipmentConfirmPhotoKey(
  photoKey: string | null | undefined
): string | null {
  const key = (photoKey ?? "").trim();
  return key.length > 0 ? key.slice(0, 512) : null;
}

/** Upload key `tenants/{tenantId}/shipment-confirm/...` bo‘lishi shart. */
export function assertShipmentConfirmPhotoKeyOwned(
  tenantId: number,
  photoKey: string | null
): void {
  if (photoKey == null) return;
  const prefix = `tenants/${tenantId}/shipment-confirm/`;
  if (!photoKey.startsWith(prefix) || photoKey.includes("..")) {
    throw new Error("PHOTO_KEY_INVALID");
  }
}
