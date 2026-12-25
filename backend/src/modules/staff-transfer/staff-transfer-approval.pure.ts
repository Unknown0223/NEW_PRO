/** Kadr o'tkazish tasdig'i — sof holat mashinasi (izoh, navbat, qaytarish). */

export type ChainStep = { step: number; user_id: number };

export type ApprovalRow = {
  step: number;
  approver_user_id: number;
  decision: string;
  voided_at: Date | string | null;
};

export type ApprovalMode = "all" | "any";

export type DecideInput = {
  mode: ApprovalMode;
  status: string;
  chain: ChainStep[];
  approvals: ApprovalRow[];
  actorId: number;
  decision: "approve" | "return";
  comment: string;
};

export type DecideError =
  | "COMMENT_REQUIRED"
  | "NOT_IN_CHAIN"
  | "NOT_YOUR_TURN"
  | "ALREADY_DECIDED"
  | "NOT_PENDING";

export type DecideResult =
  | { error: DecideError }
  | { step: number; nextStatus: "pending" | "approved" | "returned"; voidSteps: number[] };

const active = (rows: ApprovalRow[]) => rows.filter((r) => r.voided_at == null);

/** Hozir navbati kelgan bosqich (`all` da eng kichik tasdiqlanmagan). */
export function currentStep(chain: ChainStep[], approvals: ApprovalRow[]): ChainStep | null {
  const done = new Set(active(approvals).filter((a) => a.decision === "approve").map((a) => a.step));
  return [...chain].sort((a, b) => a.step - b.step).find((c) => !done.has(c.step)) ?? null;
}

export function decideTransfer(input: DecideInput): DecideResult {
  if (input.status !== "pending") return { error: "NOT_PENDING" };
  if (!input.comment.trim()) return { error: "COMMENT_REQUIRED" };
  const mine = input.chain.find((c) => c.user_id === input.actorId);
  if (!mine) return { error: "NOT_IN_CHAIN" };
  const rows = active(input.approvals);

  if (input.decision === "return") {
    // Yuqoridagi qaytarish o'zidan pastdagi barcha faol tasdiqlarni bekor qiladi.
    const voidSteps = rows.filter((r) => r.decision === "approve" && r.step < mine.step).map((r) => r.step);
    return { step: mine.step, nextStatus: "returned", voidSteps };
  }

  if (rows.some((r) => r.approver_user_id === input.actorId && r.decision === "approve")) {
    return { error: "ALREADY_DECIDED" };
  }
  if (input.mode === "any") return { step: mine.step, nextStatus: "approved", voidSteps: [] };

  const turn = currentStep(input.chain, input.approvals);
  if (!turn || turn.user_id !== input.actorId) return { error: "NOT_YOUR_TURN" };
  const approvedAfter = rows.filter((r) => r.decision === "approve").length + 1;
  return {
    step: mine.step,
    nextStatus: approvedAfter >= input.chain.length ? "approved" : "pending",
    voidSteps: []
  };
}
