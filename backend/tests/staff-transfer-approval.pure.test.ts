import { describe, expect, it } from "vitest";
import { decideTransfer, type ApprovalRow, type ChainStep } from "../src/modules/staff-transfer/staff-transfer-approval.pure";

const chain: ChainStep[] = [
  { step: 1, user_id: 10 },
  { step: 2, user_id: 20 },
  { step: 3, user_id: 30 }
];
const ok = (step: number, user_id: number): ApprovalRow => ({ step, approver_user_id: user_id, decision: "approve", voided_at: null });

describe("staff transfer approval", () => {
  it("izohsiz qaror rad etiladi", () => {
    const r = decideTransfer({ mode: "all", status: "pending", chain, approvals: [], actorId: 10, decision: "approve", comment: "  " });
    expect(r).toEqual({ error: "COMMENT_REQUIRED" });
  });

  it("zanjirdan tashqari odam qaror bera olmaydi", () => {
    const r = decideTransfer({ mode: "all", status: "pending", chain, approvals: [], actorId: 99, decision: "approve", comment: "ok" });
    expect(r).toEqual({ error: "NOT_IN_CHAIN" });
  });

  it("all: ketma-ket — yuqoridagi pastdagidan oldin tasdiqlay olmaydi", () => {
    const r = decideTransfer({ mode: "all", status: "pending", chain, approvals: [], actorId: 20, decision: "approve", comment: "ok" });
    expect(r).toEqual({ error: "NOT_YOUR_TURN" });
  });

  it("all: oxirgi tasdiq so'rovni approved qiladi", () => {
    const r = decideTransfer({
      mode: "all",
      status: "pending",
      chain,
      approvals: [ok(1, 10), ok(2, 20)],
      actorId: 30,
      decision: "approve",
      comment: "ok"
    });
    expect(r).toMatchObject({ step: 3, nextStatus: "approved" });
  });

  it("all: oraliq tasdiq pending qoldiradi, takroriy tasdiq rad etiladi", () => {
    const first = decideTransfer({ mode: "all", status: "pending", chain, approvals: [], actorId: 10, decision: "approve", comment: "ok" });
    expect(first).toMatchObject({ step: 1, nextStatus: "pending" });
    const again = decideTransfer({ mode: "all", status: "pending", chain, approvals: [ok(1, 10)], actorId: 10, decision: "approve", comment: "ok" });
    expect(again).toEqual({ error: "ALREADY_DECIDED" });
  });

  it("any: birinchi tasdiq yopadi", () => {
    const r = decideTransfer({ mode: "any", status: "pending", chain, approvals: [], actorId: 30, decision: "approve", comment: "ok" });
    expect(r).toMatchObject({ step: 3, nextStatus: "approved" });
  });

  it("yuqoridagi qaytarish pastdagi tasdiqlarni bekor qiladi", () => {
    const r = decideTransfer({
      mode: "all",
      status: "pending",
      chain,
      approvals: [ok(1, 10), ok(2, 20)],
      actorId: 30,
      decision: "return",
      comment: "qayta ko'rib chiqing"
    });
    expect(r).toMatchObject({ step: 3, nextStatus: "returned", voidSteps: [1, 2] });
  });

  it("pending bo'lmagan so'rovga qaror yo'q", () => {
    const r = decideTransfer({ mode: "any", status: "approved", chain, approvals: [], actorId: 10, decision: "approve", comment: "ok" });
    expect(r).toEqual({ error: "NOT_PENDING" });
  });
});
