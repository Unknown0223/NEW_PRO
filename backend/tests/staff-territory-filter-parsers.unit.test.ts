import { describe, expect, it } from "vitest";
import {
  parseAgentListFilters,
  parseAuditorListFilters,
  parseCollectorListFilters,
  parseOperatorListFilters
} from "../src/modules/staff/staff.route.schemas.parsers";

describe("staff territory list filter parsers", () => {
  it("parses agent oblast→city cascade params", () => {
    const f = parseAgentListFilters({
      territory_oblast: "Andijon",
      territory_city: "Asaka"
    });
    expect(f.territory_oblast).toBe("Andijon");
    expect(f.territory_city).toBe("Asaka");
  });

  it("parses collector oblast→city (aligned with expeditors)", () => {
    const f = parseCollectorListFilters({
      is_active: "true",
      territory_oblast: "Namangan",
      territory_city: "Namangan"
    });
    expect(f.is_active).toBe(true);
    expect(f.territory_oblast).toBe("Namangan");
    expect(f.territory_city).toBe("Namangan");
  });

  it("parses collector branch with territory cascade", () => {
    const f = parseCollectorListFilters({
      branch: "Andijon",
      territory_oblast: "Andijon",
      territory_city: "Asaka"
    });
    expect(f.branch).toBe("Andijon");
    expect(f.territory_oblast).toBe("Andijon");
    expect(f.territory_city).toBe("Asaka");
  });

  it("parses auditor oblast→city", () => {
    const f = parseAuditorListFilters({
      territory_oblast: "Buxoro",
      territory_city: "Buxoro"
    });
    expect(f.territory_oblast).toBe("Buxoro");
    expect(f.territory_city).toBe("Buxoro");
  });

  it("parses auditor branch with territory cascade", () => {
    const f = parseAuditorListFilters({
      branch: "Fargona",
      territory_oblast: "Fargona",
      territory_city: "Qoqon"
    });
    expect(f.branch).toBe("Fargona");
    expect(f.territory_oblast).toBe("Fargona");
    expect(f.territory_city).toBe("Qoqon");
  });

  it("parses operator branch, position and role", () => {
    const f = parseOperatorListFilters({
      is_active: "true",
      branch: "Andijon",
      position: "Кассир",
      role: "manager"
    });
    expect(f.is_active).toBe(true);
    expect(f.branch).toBe("Andijon");
    expect(f.position).toBe("Кассир");
    expect(f.role).toBe("manager");
  });
});
