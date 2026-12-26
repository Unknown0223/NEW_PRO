import { managerRequiredForRole } from "./staff-transfer-lifecycle.pure";

export function hireRequestError(input: {
  to_role: string;
  user_id: number;
  manager_id: number | null;
}): "ADMIN_TARGET" | "NO_MANAGER" | "BAD_USER" | null {
  if (input.to_role === "admin") return "ADMIN_TARGET";
  if (!input.user_id) return "BAD_USER";
  if (managerRequiredForRole(input.to_role) && input.manager_id == null) return "NO_MANAGER";
  return null;
}

export function fireRequestError(input: { user_id: number; is_active: boolean }): "BAD_USER" | null {
  if (!input.user_id || !input.is_active) return "BAD_USER";
  return null;
}
