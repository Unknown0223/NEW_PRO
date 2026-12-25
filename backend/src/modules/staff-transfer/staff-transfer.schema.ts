import { z } from "zod";
import { staffPasswordSchema } from "../auth/password-policy.schema";

const roleKey = z.string().trim().regex(/^[a-z_]{2,40}$/);
const optId = z.number().int().positive().nullable().optional();

export const staffTransferSettingsSchema = z.object({
  allowed_transitions: z.array(z.object({ from: roleKey, to: roleKey })).max(500),
  approver_roles: z.array(roleKey).max(50),
  approver_user_ids: z.array(z.number().int().positive()).max(500),
  probation_days_by_role: z.record(roleKey, z.number().int().min(0).max(365))
});

export const staffTransferCreateSchema = z.object({
  kind: z.enum(["transfer", "hire", "fire"]).optional(),
  user_id: z.number().int().positive().optional(),
  to_role: roleKey.optional(),
  to_slot_id: optId,
  to_cash_desk_id: optId,
  to_manager_user_id: optId,
  effective_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  approval_mode: z.enum(["all", "any"]),
  reason: z.string().trim().min(3).max(2000),
  probation_days: z.number().int().min(0).max(365).optional(),
  web_login: z.string().trim().min(1).max(80).optional(),
  web_password: staffPasswordSchema.optional(),
  hire_name: z.string().trim().min(2).max(200).optional(),
  hire_login: z.string().trim().min(1).max(80).optional(),
  hire_password: staffPasswordSchema.optional()
}).superRefine((v, ctx) => {
  const kind = v.kind ?? "transfer";
  if (kind === "hire") {
    if (!v.to_role) ctx.addIssue({ code: "custom", message: "to_role", path: ["to_role"] });
    if (!v.hire_name) ctx.addIssue({ code: "custom", message: "hire_name", path: ["hire_name"] });
    if (!v.hire_login) ctx.addIssue({ code: "custom", message: "hire_login", path: ["hire_login"] });
    if (!v.hire_password) ctx.addIssue({ code: "custom", message: "hire_password", path: ["hire_password"] });
    return;
  }
  if (!v.user_id) ctx.addIssue({ code: "custom", message: "user_id", path: ["user_id"] });
  if (kind === "transfer" && !v.to_role) ctx.addIssue({ code: "custom", message: "to_role", path: ["to_role"] });
});

export const staffTransferDecisionSchema = z.object({
  comment: z.string().trim().min(1).max(2000)
});

export const staffTransferListQuerySchema = z.object({
  status: z.enum(["pending", "approved", "returned", "cancelled", "applied"]).optional(),
  user_id: z.coerce.number().int().positive().optional()
});

export const managerBodySchema = z.object({
  manager_user_id: z.number().int().positive().nullable()
});

export const staffTransferReportQuerySchema = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
});

export type StaffTransferCreateInput = z.infer<typeof staffTransferCreateSchema>;
