import type { AgentMobileConfigV1 } from "./agent-mobile-config.types";

/**
 * Eski APK (`visit_geo_check`): null/0 → majburiy 300 m.
 * Web checkbox off DB da null — shu APKlar uchun sync javobida
 * Yer diametridan katta radius yuboriladi, masofa tekshiruvi amalda o‘tadi.
 * Server guardlari (`resolveOrderVisitRadiusM`) bu shimni ishlatmaydi.
 */
export const LEGACY_DISABLED_OUTLET_RADIUS_M = 20_000_000;

export function isOutletRadiusEnforced(radiusM: number | null | undefined): boolean {
  return radiusM != null && radiusM > 0 && radiusM < LEGACY_DISABLED_OUTLET_RADIUS_M;
}

/** Faqat mobil sync payload: off → legacy-safe radius. */
export function withLegacyDisabledOutletRadiusCompat(mc: AgentMobileConfigV1): AgentMobileConfigV1 {
  const radius = mc.misc?.require_within_outlet_radius_m;
  if (isOutletRadiusEnforced(radius)) return mc;
  return {
    ...mc,
    misc: {
      ...(mc.misc ?? {}),
      require_within_outlet_radius_m: LEGACY_DISABLED_OUTLET_RADIUS_M
    }
  };
}
