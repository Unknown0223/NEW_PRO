import { prisma } from "../../config/database";
import { applyStaffTransferIfDue } from "./staff-transfer.apply";
import { parseChain } from "./staff-transfer.chain";
import { currentStep, decideTransfer } from "./staff-transfer-approval.pure";
import { notifyUsers, userDisplayName } from "./staff-transfer.notify";
import { staffTransferRoleLabel } from "./staff-transfer-role-label.pure";

const ERROR_STATUS: Record<string, number> = {
  COMMENT_REQUIRED: 400,
  NOT_IN_CHAIN: 403,
  NOT_YOUR_TURN: 409,
  ALREADY_DECIDED: 409,
  NOT_PENDING: 409
};

export function approvalErrorStatus(code: string): number | null {
  return ERROR_STATUS[code] ?? null;
}

/** Tasdiq yoki qaytarish. HR va zanjirdan tashqari hech kim qaror bera olmaydi. */
export async function decideStaffTransfer(
  tenantId: number,
  requestId: number,
  actor: { id: number; role: string },
  decision: "approve" | "return",
  comment: string
) {
  if (actor.role === "hr") throw new Error("NOT_IN_CHAIN");
  const reqRow = await prisma.staffTransferRequest.findFirst({
    where: { id: requestId, tenant_id: tenantId },
    include: { approvals: true }
  });
  if (!reqRow) throw new Error("NOT_FOUND");
  const chain = parseChain(reqRow.chain);
  const result = decideTransfer({
    mode: reqRow.approval_mode === "any" ? "any" : "all",
    status: reqRow.status,
    chain,
    approvals: reqRow.approvals,
    actorId: actor.id,
    decision,
    comment
  });
  if ("error" in result) throw new Error(result.error);

  const now = new Date();
  await prisma.$transaction(async (tx) => {
    // Holat hali `pending` ekanini tranzaksiya ichida qayta tekshiramiz (parallel qaror).
    const fresh = await tx.staffTransferRequest.findFirst({
      where: { id: requestId, tenant_id: tenantId, status: "pending" },
      select: { id: true }
    });
    if (!fresh) throw new Error("NOT_PENDING");
    if (result.voidSteps.length > 0) {
      await tx.staffTransferApproval.updateMany({
        where: { request_id: requestId, voided_at: null, step: { in: result.voidSteps } },
        data: { voided_at: now }
      });
    }
    await tx.staffTransferApproval.create({
      data: {
        tenant_id: tenantId,
        request_id: requestId,
        step: result.step,
        approver_user_id: actor.id,
        decision,
        comment: comment.trim()
      }
    });
    await tx.staffTransferRequest.update({
      where: { id: requestId },
      data: {
        status: result.nextStatus,
        decided_at: result.nextStatus === "pending" ? null : now
      }
    });
  });

  const name =
    reqRow.user_id != null ? await userDisplayName(tenantId, reqRow.user_id) : (reqRow.hire_name ?? "");
  if (result.nextStatus === "returned") {
    await notifyUsers(tenantId, [reqRow.created_by], "Перевод возвращён", `${name}: ${comment.trim()}`);
  } else if (result.nextStatus === "approved") {
    await notifyUsers(
      tenantId,
      [...(reqRow.user_id != null ? [reqRow.user_id] : []), reqRow.created_by],
      "Перевод утверждён",
      `${name}: ${staffTransferRoleLabel(reqRow.from_role)} → ${staffTransferRoleLabel(reqRow.to_role)}`
    );
    await applyStaffTransferIfDue(tenantId, requestId);
  } else {
    const approvals = await prisma.staffTransferApproval.findMany({ where: { request_id: requestId } });
    const next = currentStep(chain, approvals);
    if (next) {
      await notifyUsers(
        tenantId,
        [next.user_id],
        "Перевод сотрудника: требуется решение",
        `${name}: ${staffTransferRoleLabel(reqRow.from_role)} → ${staffTransferRoleLabel(reqRow.to_role)}`
      );
    }
  }
  return prisma.staffTransferRequest.findFirst({ where: { id: requestId, tenant_id: tenantId } });
}
