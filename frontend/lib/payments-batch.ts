import { api } from "@/lib/api";

export type PaymentBatchCreateResult = {
  created: unknown[];
  failed: Array<{ index: number; error: string }>;
};

export async function createPaymentsBatch(
  tenantSlug: string,
  items: Array<Record<string, unknown>>
): Promise<PaymentBatchCreateResult> {
  const { data } = await api.post<PaymentBatchCreateResult>(`/api/${tenantSlug}/payments/batch`, { items });
  if (data.failed.length > 0) {
    const first = data.failed[0];
    throw new Error(first?.error || "BATCH_PAYMENT_FAILED");
  }
  return data;
}
