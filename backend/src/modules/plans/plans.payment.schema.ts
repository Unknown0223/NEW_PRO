import { z } from "zod";

export const paymentPlanQuerySchema = z.object({
  month: z.coerce.number().int().min(1).max(12),
  year: z.coerce.number().int().min(2000).max(2100)
});

const amountField = z
  .union([z.string().trim().max(32), z.number()])
  .transform((v) => (typeof v === "number" ? v : Number(v.replace(/\s+/g, "").replace(",", "."))))
  .refine((v) => Number.isFinite(v) && v >= 0 && v <= 1e15, { message: "BAD_AMOUNT" });

export const savePaymentPlansBodySchema = z
  .object({
    month: z.coerce.number().int().min(1).max(12),
    year: z.coerce.number().int().min(2000).max(2100),
    rows: z
      .array(
        z
          .object({
            user_id: z.number().int().positive(),
            amount: amountField,
            comment: z.string().trim().max(500).nullable().optional()
          })
          .strict()
      )
      .min(1)
      .max(3000)
  })
  .strict();

export type PaymentPlanQuery = z.infer<typeof paymentPlanQuerySchema>;
export type SavePaymentPlansBody = z.infer<typeof savePaymentPlansBodySchema>;
