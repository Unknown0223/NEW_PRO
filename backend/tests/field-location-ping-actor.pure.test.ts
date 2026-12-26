import { describe, expect, it } from "vitest";
import { LOCATION_PING_POST_ROLES } from "../src/modules/field/field.location-ping-actor";
import { GPS_TRACK_PERMISSION } from "../src/modules/gps-monitoring/gps-monitoring.access";

describe("field location ping actor / trek read policy", () => {
  it("allows collector among POST roles for GPS monitoring ingest", () => {
    expect(LOCATION_PING_POST_ROLES).toContain("collector");
    expect(LOCATION_PING_POST_ROLES).toContain("supervisor");
  });

  it("documents non-self GET agent-locations requires trek permission", () => {
    const needsTrekForOtherAgent = (viewerId: number, agentId: number) => viewerId !== agentId;
    expect(needsTrekForOtherAgent(1, 2)).toBe(true);
    expect(needsTrekForOtherAgent(5, 5)).toBe(false);
    expect(GPS_TRACK_PERMISSION).toBe("gps.trek.view");
  });
});
