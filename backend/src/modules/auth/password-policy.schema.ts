import { z } from "zod";
import { isPasswordAllowed } from "./password-policy.pure";

/** Foydalanuvchiga ko‘rinadigan xabar (frontend `details.fieldErrors.password` orqali ko‘rsatadi). */
export const STAFF_PASSWORD_POLICY_MESSAGE = "Пароль: минимум 8 символов, буквы и цифры.";

/** Xodim parolini Zod darajasida tekshirish — service'dagi `assertPasswordPolicy` bilan bir xil qoida. */
export const staffPasswordSchema = z
  .string()
  .refine((v) => isPasswordAllowed(v), { message: STAFF_PASSWORD_POLICY_MESSAGE });
