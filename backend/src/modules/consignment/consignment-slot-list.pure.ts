/** Konsignatsiya qatori: faol ish o‘rni, xodim bog‘langan yoki yo‘q. */

export type ConsignmentWorkplaceNameInput = {
  occupantName: string | null;
  slotLabel: string | null;
  slotCode: string;
};

export function consignmentWorkplaceDisplayName(input: ConsignmentWorkplaceNameInput): string {
  const occupant = input.occupantName?.trim() ?? "";
  if (occupant) return occupant;
  const label = input.slotLabel?.trim() ?? "";
  if (label) return label;
  return input.slotCode.trim();
}

export function consignmentWorkplaceSupervisorId(
  occupantSupervisorId: number | null | undefined,
  slotSupervisorId: number | null | undefined
): number | null {
  if (occupantSupervisorId != null && occupantSupervisorId > 0) return occupantSupervisorId;
  if (slotSupervisorId != null && slotSupervisorId > 0) return slotSupervisorId;
  return null;
}

export function consignmentWorkplaceMatchesDirection(
  slotDirectionId: number | null | undefined,
  occupantDirectionId: number | null | undefined,
  tradeDirectionId: number,
  occupantLegacyDirection?: string | null,
  legacyVariants?: string[]
): boolean {
  if (slotDirectionId === tradeDirectionId) return true;
  if (slotDirectionId != null) return false;
  if (occupantDirectionId === tradeDirectionId) return true;
  const legacy = occupantLegacyDirection?.trim().toLowerCase() ?? "";
  if (legacy && (legacyVariants ?? []).some((v) => v.trim().toLowerCase() === legacy)) return true;
  if (occupantDirectionId == null && !legacy) return true;
  return false;
}

export function consignmentWorkplaceSearchHaystack(parts: {
  slotCode: string;
  slotLabel: string | null;
  occupantName: string | null;
  occupantCode: string | null;
  occupantLogin: string | null;
}): string {
  return [
    parts.slotCode,
    parts.slotLabel,
    parts.occupantName,
    parts.occupantCode,
    parts.occupantLogin
  ]
    .map((x) => (x ?? "").trim())
    .filter(Boolean)
    .join(" ");
}
