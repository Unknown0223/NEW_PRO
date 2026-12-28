import { api } from "@/lib/api";

export type PaymentPlanRow = {
  user_id: number;
  name: string;
  code: string | null;
  branch: string | null;
  supervisor_id: number | null;
  supervisor_name: string | null;
  is_active: boolean;
  plan: number;
  fact: number;
  pct: number;
  comment: string | null;
};

export type PaymentPlanData = {
  month: number;
  year: number;
  rows: PaymentPlanRow[];
  totals: { plan: number; fact: number; pct: number; without_plan: number };
};

export const paymentPlanKeys = {
  month: (tenantSlug: string, year: number, month: number) =>
    ["plans", "setup", "payment", tenantSlug, year, month] as const
};

export async function fetchPaymentPlans(
  tenantSlug: string,
  year: number,
  month: number
): Promise<PaymentPlanData> {
  const qs = new URLSearchParams({ year: String(year), month: String(month) });
  const { data } = await api.get<{ data: PaymentPlanData }>(
    `/api/${tenantSlug}/plans/setup/payment?${qs.toString()}`
  );
  return data.data;
}

export async function savePaymentPlans(
  tenantSlug: string,
  body: { year: number; month: number; rows: Array<{ user_id: number; amount: number }> }
): Promise<{ saved: number; removed: number }> {
  const { data } = await api.put<{ data: { saved: number; removed: number } }>(
    `/api/${tenantSlug}/plans/setup/payment`,
    body
  );
  return data.data;
}
