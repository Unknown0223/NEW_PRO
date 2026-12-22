/**
 * Ikki kishilik tasdiqlash qoidalari (sof).
 *
 * Yuqori ta’sirli amallar (narx, rol, sozlama) bir kishi tomonidan
 * tasdiqlanmaydi: birinchi tasdiqlovchi token uchun «birinchi rozilik»
 * yozadi, ikkinchi (boshqa) xodim amalni bajaradi.
 *
 * Qoidalar:
 *  - birinchi va ikkinchi tasdiqlovchi bir xil bo‘lmasligi shart;
 *  - ikkinchi tasdiqlovchi ham yozish ruxsatiga ega bo‘lishi kerak;
 *  - rozilik token muddati ichida amal qiladi.
 */

export type DualDecision =
  | { state: "pending"; firstApprover: number; message: string }
  | { state: "ready"; firstApprover: number; secondApprover: number; message: string }
  | { state: "self"; message: string };

/** Birinchi rozilikni baholaydi (yozilgan qiymat yoki `null`). */
export function evaluateDual(input: {
  currentUserId: number;
  firstApprover: number | null | undefined;
  toolTitle?: string;
}): DualDecision {
  const title = input.toolTitle ?? "Bu amal";
  if (!input.firstApprover) {
    return {
      state: "pending",
      firstApprover: input.currentUserId,
      message: `${title} uchun ikkinchi tasdiqlovchi kerak. So‘rov yuborildi — boshqa rahbar tasdiqlasin.`
    };
  }
  if (input.firstApprover === input.currentUserId) {
    return {
      state: "self",
      message: "Bir kishi ikki marta tasdiqlay olmaydi — boshqa rahbarga yuboring."
    };
  }
  return {
    state: "ready",
    firstApprover: input.firstApprover,
    secondApprover: input.currentUserId,
    message: `Ikkinchi tasdiq olindi (birinchi: #${input.firstApprover}). Amal bajarildi.`
  };
}

/** Ikki kishilik tasdiq talab qiladigan tool’lar ro‘yxati. */
export const DUAL_APPROVAL_TOOLS = new Set([
  "write.update_settings",
  "write.update_employee",
  "write.set_price"
]);

export function needsDualApproval(toolId: string): boolean {
  return DUAL_APPROVAL_TOOLS.has(toolId);
}

/**
 * Ikki kishilik tasdiq faqat `AI_DUAL_APPROVAL=1` bo‘lsa yoqiladi: ikkinchi
 * tasdiqlovchiga tokenni yetkazadigan «kutilayotgan tasdiqlar» oynasi hali yo‘q.
 */
export function dualApprovalEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.AI_DUAL_APPROVAL === "1";
}
