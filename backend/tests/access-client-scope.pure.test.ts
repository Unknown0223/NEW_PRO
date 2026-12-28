import { describe, expect, it } from "vitest";
import { buildClientAccessScopeWhere } from "../src/modules/access/access-client-scope.pure";
import {
  buildClientAgentScopeWhere,
  type ScopedReportActor
} from "../src/modules/access/access-staff-scope";

describe("buildClientAccessScopeWhere — pure AND", () => {
  it("faqat ombor — warehouse_id, agent shart yo‘q", () => {
    expect(
      buildClientAccessScopeWhere({
        userId: 149,
        role: "operator",
        staff_dimension_bound: false,
        bound_agent_ids: [5, 9],
        warehouse_ids: [2]
      })
    ).toEqual({ AND: [{ warehouse_id: { in: [2] } }] });
  });

  it("ombor + hodim — AND", () => {
    const w = buildClientAccessScopeWhere({
      userId: 149,
      role: "operator",
      staff_dimension_bound: true,
      bound_agent_ids: [5],
      warehouse_ids: [2]
    });
    expect(w).toMatchObject({
      AND: expect.arrayContaining([
        { warehouse_id: { in: [2] } },
        { OR: expect.any(Array) }
      ])
    });
  });

  it("ikki filtr: hudud + ombor", () => {
    expect(
      buildClientAccessScopeWhere({
        userId: 1,
        role: "operator",
        warehouse_ids: [2],
        territory_region_keys: ["ANDIJON VILOYATI"]
      })
    ).toEqual({
      AND: [
        { warehouse_id: { in: [2] } },
        {
          OR: [
            { region: { equals: "ANDIJON VILOYATI", mode: "insensitive" } },
            { city: { equals: "ANDIJON VILOYATI", mode: "insensitive" } },
            { zone: { equals: "ANDIJON VILOYATI", mode: "insensitive" } }
          ]
        }
      ]
    });
  });

  it("admin — cheklov yo‘q", () => {
    expect(
      buildClientAccessScopeWhere({
        userId: 1,
        role: "admin",
        bound_agent_ids: [9],
        warehouse_ids: [2]
      })
    ).toBeNull();
  });

  it("hech narsa biriktirilmagan — bo‘sh", () => {
    expect(
      buildClientAccessScopeWhere({
        userId: 3,
        role: "operator",
        bound_agent_ids: [],
        warehouse_ids: []
      })
    ).toEqual({ id: { in: [] } });
  });

  it("yo‘nalish bog‘langanda agent.trade_direction_id", () => {
    expect(
      buildClientAccessScopeWhere({
        userId: 1,
        role: "operator",
        trade_direction_ids: [7],
        warehouse_ids: [2]
      })
    ).toEqual({
      AND: [
        { warehouse_id: { in: [2] } },
        { agent: { is: { trade_direction_id: { in: [7] } } } }
      ]
    });
  });

  it("kassa bog‘langanda cash_desk_id", () => {
    expect(
      buildClientAccessScopeWhere({
        userId: 1,
        role: "operator",
        cash_desk_ids: [3],
        warehouse_ids: [2]
      })
    ).toEqual({
      AND: [
        { warehouse_id: { in: [2] } },
        { OR: [{ cash_desk_id: { in: [3] } }, { cash_desk_id: null }] }
      ]
    });
  });

  it("ombor va filial ombori alohida AND (birlashtirilmaydi)", () => {
    expect(
      buildClientAccessScopeWhere({
        userId: 1,
        role: "operator",
        warehouse_ids: [2, 3],
        branch_warehouse_ids: [3, 4],
        branch_dimension_bound: true
      })
    ).toEqual({
      AND: [{ warehouse_id: { in: [2, 3] } }, { warehouse_id: { in: [3, 4] } }]
    });
  });

  it("filial bog‘langan, ombor topilmadi — deny", () => {
    expect(
      buildClientAccessScopeWhere({
        userId: 1,
        role: "operator",
        warehouse_ids: [2],
        branch_warehouse_ids: [],
        branch_dimension_bound: true
      })
    ).toEqual({
      AND: [{ warehouse_id: { in: [2] } }, { warehouse_id: { in: [] } }]
    });
  });

  it("faqat filial bog‘langan va bo‘sh — deny", () => {
    expect(
      buildClientAccessScopeWhere({
        userId: 1,
        role: "operator",
        branch_dimension_bound: true
      })
    ).toEqual({ AND: [{ warehouse_id: { in: [] } }] });
  });
});

describe("buildClientAgentScopeWhere — wrapper", () => {
  it("admin — cheklov yo‘q", () => {
    const actor: ScopedReportActor = {
      userId: 1,
      role: "admin",
      bound_agent_ids: [9],
      warehouse_ids: [2]
    };
    expect(buildClientAgentScopeWhere(actor)).toBeNull();
  });

  it("faqat agentlar (hodim bog‘langan) — agent_id yoki assignment", () => {
    const actor: ScopedReportActor = {
      userId: 3,
      role: "operator",
      staff_dimension_bound: true,
      bound_agent_ids: [10, 11],
      warehouse_ids: []
    };
    expect(buildClientAgentScopeWhere(actor)).toEqual({
      AND: [
        {
          OR: [
            { agent_id: { in: [10, 11] } },
            { agent_assignments: { some: { agent_id: { in: [10, 11] } } } }
          ]
        }
      ]
    });
  });

  it("ombor biriktirilgan, hodim yo‘q — faqat ombor AND", () => {
    const actor: ScopedReportActor = {
      userId: 149,
      role: "operator",
      bound_agent_ids: [5, 9],
      warehouse_ids: [2]
    };
    expect(buildClientAgentScopeWhere(actor)).toEqual({
      AND: [{ warehouse_id: { in: [2] } }]
    });
  });

  it("faqat ombor (agentlar bo‘sh) — ombordagi hammasi", () => {
    const actor: ScopedReportActor = {
      userId: 149,
      role: "operator",
      bound_agent_ids: [],
      warehouse_ids: [2]
    };
    expect(buildClientAgentScopeWhere(actor)).toEqual({
      AND: [{ warehouse_id: { in: [2] } }]
    });
  });

  it("hech narsa biriktirilmagan — bo‘sh", () => {
    const actor: ScopedReportActor = {
      userId: 3,
      role: "operator",
      bound_agent_ids: [],
      warehouse_ids: []
    };
    expect(buildClientAgentScopeWhere(actor)).toEqual({ id: { in: [] } });
  });

  it("territory_terms wrapper orqali hudud", () => {
    const actor: ScopedReportActor = {
      userId: 1,
      role: "operator",
      warehouse_ids: [2],
      territory_terms: ["ANDIJON VILOYATI"]
    };
    expect(buildClientAgentScopeWhere(actor)).toEqual({
      AND: [
        { warehouse_id: { in: [2] } },
        {
          OR: [
            { region: { equals: "ANDIJON VILOYATI", mode: "insensitive" } },
            { city: { equals: "ANDIJON VILOYATI", mode: "insensitive" } },
            { zone: { equals: "ANDIJON VILOYATI", mode: "insensitive" } }
          ]
        }
      ]
    });
  });
});