/** So'rov holati: qayta yuborish, bekor qilish (sof). */

export function canResubmitStaffTransfer(status: string): boolean {
  return status === "returned";
}

export function canCancelStaffTransfer(status: string): boolean {
  return status === "pending";
}

/** Direktor — eng yuqori rahbar, rahbarsiz qolishi mumkin. */
export function managerRequiredForRole(role: string): boolean {
  return role !== "director";
}
