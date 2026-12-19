import { describe, expect, it } from "vitest";
import {
  LEGACY_DISABLED_OUTLET_RADIUS_M,
  isOutletRadiusEnforced,
  withLegacyDisabledOutletRadiusCompat
} from "../src/modules/staff/agent-mobile-config.outlet-radius-compat";

describe("legacy outlet radius mobile compat", () => {
  it("treats null/0/huge as off; positive below sentinel as on", () => {
    expect(isOutletRadiusEnforced(null)).toBe(false);
    expect(isOutletRadiusEnforced(undefined)).toBe(false);
    expect(isOutletRadiusEnforced(0)).toBe(false);
    expect(isOutletRadiusEnforced(LEGACY_DISABLED_OUTLET_RADIUS_M)).toBe(false);
    expect(isOutletRadiusEnforced(250)).toBe(true);
    expect(isOutletRadiusEnforced(300)).toBe(true);
  });

  it("sync payload: disabled radius becomes legacy-safe huge value", () => {
    const off = withLegacyDisabledOutletRadiusCompat({
      schema_version: 1,
      misc: { visit_start_end_enabled: true, require_within_outlet_radius_m: null }
    });
    expect(off.misc?.require_within_outlet_radius_m).toBe(LEGACY_DISABLED_OUTLET_RADIUS_M);
    expect(off.misc?.visit_start_end_enabled).toBe(true);

    const missing = withLegacyDisabledOutletRadiusCompat({ schema_version: 1 });
    expect(missing.misc?.require_within_outlet_radius_m).toBe(LEGACY_DISABLED_OUTLET_RADIUS_M);

    const on = withLegacyDisabledOutletRadiusCompat({
      schema_version: 1,
      misc: { require_within_outlet_radius_m: 250 }
    });
    expect(on.misc?.require_within_outlet_radius_m).toBe(250);
  });
});
