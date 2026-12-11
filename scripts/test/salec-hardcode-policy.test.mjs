import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  classifyViolations,
  findHardcodeHits,
  isStrictPath
} from "../lib/salec-hardcode-policy.mjs";

describe("salec hardcode policy", () => {
  it("detects teal/emerald utilities and transition-all", () => {
    const hits = findHardcodeHits(`
      className="bg-teal-600 text-emerald-500"
      className="transition-all duration-200"
      /* clean */
      className="salec-action-fill"
    `);
    assert.equal(hits.filter((h) => h.kind === "color").length, 1);
    assert.equal(hits.filter((h) => h.kind === "transition-all").length, 1);
  });

  it("marks design-system paths as strict", () => {
    assert.equal(isStrictPath("frontend/components/design-system/form-field.tsx"), true);
    assert.equal(isStrictPath("frontend/components/orders/orders-list.tsx"), false);
  });

  it("fails new hardcodes outside allowlist; allows listed legacy", () => {
    const fileHits = new Map([
      ["frontend/components/design-system/x.tsx", [{ line: 1, kind: "color", text: "bg-teal-500" }]],
      ["frontend/components/legacy/y.tsx", [{ line: 2, kind: "color", text: "bg-emerald-500" }]],
      ["frontend/components/legacy/z.tsx", [{ line: 3, kind: "color", text: "text-teal-700" }]]
    ]);
    const { violations } = classifyViolations(
      fileHits,
      new Set(["frontend/components/legacy/y.tsx"])
    );
    assert.equal(violations.length, 2);
    assert.ok(violations.some((v) => v.reason === "strict-zone"));
    assert.ok(violations.some((v) => v.file.includes("legacy/z.tsx") && v.reason === "not-allowlisted"));
  });

  it("rejects allowlist entries that point at the strict zone", () => {
    const bad = [...new Set(["frontend/components/design-system/form-field.tsx"])].filter(isStrictPath);
    assert.equal(bad.length, 1);
  });
});
