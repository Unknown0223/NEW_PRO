/** Tasdiqlovchi zanjirga kiradimi: faqat sozlama, HR hech qachon. */

export function chainIncludesApprover(
  user: { id: number; role: string },
  settings: { approver_roles: string[]; approver_user_ids: number[] }
): boolean {
  if (user.role === "hr") return false;
  return settings.approver_roles.includes(user.role) || settings.approver_user_ids.includes(user.id);
}

/** Direktor tepasi bo'sh: ierarxiya zanjiri yo'q bo'lsa sozlamadagi odamlar (o'zi emas). */
export function withDirectorApproverFallback(
  chain: { step: number; user_id: number }[],
  user: { id: number; role: string },
  settings: { approver_user_ids: number[] }
): { step: number; user_id: number }[] {
  if (chain.length > 0 || user.role !== "director") return chain;
  return settings.approver_user_ids
    .filter((id) => id !== user.id)
    .map((user_id, i) => ({ step: i + 1, user_id }));
}
