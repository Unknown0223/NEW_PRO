import { describe, expect, it } from "vitest";
import {
  inferGpsStopModule,
  roleFilterToDbRoles,
  supervisorPickerLabel
} from "../src/modules/gps-monitoring/gps-monitoring.helpers";

describe("supervisorPickerLabel", () => {
  it("returns trimmed name without code wrapper", () => {
    expect(supervisorPickerLabel("  Jakbarova Muslima  ")).toBe("Jakbarova Muslima");
  });

  it("falls back when name empty", () => {
    expect(supervisorPickerLabel("")).toBe("—");
    expect(supervisorPickerLabel(null, "Noma'lum")).toBe("Noma'lum");
  });
});

describe("inferGpsStopModule", () => {
  it("reads explicit module/kind/stop_type", () => {
    expect(inferGpsStopModule({ module: "warehouse" })).toBe("warehouse");
    expect(inferGpsStopModule({ kind: "АЗС" })).toBe("fuel");
    expect(inferGpsStopModule({ stop_type: "cash" })).toBe("cash");
    expect(inferGpsStopModule({ module: "start" })).toBe("start");
  });

  it("infers from stop title", () => {
    expect(inferGpsStopModule({ client_name: "Склад Юнусабад" })).toBe("warehouse");
    expect(inferGpsStopModule({ name: "АЗС Lukoil" })).toBe("fuel");
  });

  it("uses index 0 as start, else client", () => {
    expect(inferGpsStopModule({ index: 0, client_name: "Darina Market" })).toBe("start");
    expect(inferGpsStopModule({ index: 1, client_name: "Darina Market" })).toBe("client");
  });
});

describe("roleFilterToDbRoles", () => {
  it("maps UI role chips to DB roles", () => {
    expect(roleFilterToDbRoles("agent")).toEqual(["agent"]);
    expect(roleFilterToDbRoles("delivery")).toEqual(["expeditor"]);
    expect(roleFilterToDbRoles("inkasator")).toEqual(["collector"]);
    expect(roleFilterToDbRoles("vansell")).toEqual(["agent"]);
    expect(roleFilterToDbRoles("all").sort()).toEqual(
      ["agent", "collector", "expeditor", "supervisor"].sort()
    );
  });
});
