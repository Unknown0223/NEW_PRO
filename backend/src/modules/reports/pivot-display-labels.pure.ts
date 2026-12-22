/**
 * Virtual Pivot qatorlarida enum/kod → odam o‘qiydigan RU nom.
 * Filtr API qiymatlari kod bo‘lib qolishi mumkin; grain/exportda faqat nom.
 */

import {
  resolvePaymentMethodRefToLabel,
  type PaymentMethodEntryDto
} from "../tenant-settings/finance-refs";

export const CASH_TXN_KIND_LABELS: Record<string, string> = {
  client_payment: "Оплата клиента",
  client_expense: "Расход клиента",
  expense: "Расход",
  supplier_payment: "Оплата поставщику",
  payment: "Оплата клиента"
};

export const CASH_DIRECTION_LABELS: Record<string, string> = {
  in: "Приход",
  out: "Расход"
};

export const EXPENSE_STATUS_LABELS: Record<string, string> = {
  draft: "Черновик",
  approved: "Утверждён",
  rejected: "Отклонён"
};

export const EXPENSE_SOURCE_TYPE_LABELS: Record<string, string> = {
  manual: "Вручную",
  payroll_advance: "Аванс",
  payroll_salary: "Зарплата",
  cash_handover: "Сдача кассы"
};

export const PLAN_AGENT_STATUS_LABELS: Record<string, string> = {
  done: "Выполнено",
  over: "Перевыполнение",
  warn: "Частично",
  pending: "Ожидается",
  off: "Выходной",
  no_plan: "Нет плана"
};

/** expense_type: payroll kodlari → nom; boshqa qiymatlar odatda spravochnik nomi. */
export const EXPENSE_TYPE_LABELS: Record<string, string> = {
  payroll_advance: "Аванс",
  payroll_salary: "Зарплата",
  cash_handover: "Сдача кассы"
};

export const ACCESS_ENTITY_TYPE_LABELS: Record<string, string> = {
  user: "Пользователь",
  role: "Роль",
  access_bulk: "Массовое изменение",
  order: "Заказ",
  client: "Клиент",
  staff: "Сотрудник",
  warehouse: "Склад",
  tenant_settings: "Настройки"
};

export type PivotClientRefEntry = {
  id: string;
  name: string;
  code?: string | null;
};

/** Katalog topilmasa — keng tarqalgan payment_type kodlari. */
export const LEGACY_PAYMENT_DISPLAY_LABELS: Record<string, string> = {
  cash: "Наличка",
  naqd: "Наличка",
  naxt: "Наличка",
  naqd_pul: "Наличка",
  "наличные": "Наличка",
  terminal: "Терминал",
  plastik: "Пластик",
  transfer: "Перечисление",
  perechisleniye: "Перечисление",
  perechislenie: "Перечисление",
  perechis: "Перечисление",
  bank_transfer: "Перечисление",
  "o‘tkazma": "Перечисление",
  otkazma: "Перечисление",
  tenge: "Тенге",
  boshqa: "Другое"
};

export function pivotLookupLabel(
  map: Record<string, string>,
  value: string | null | undefined
): string {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  return map[raw] ?? map[raw.toLowerCase()] ?? raw;
}

export function cashTxnKindLabel(value: string | null | undefined): string {
  return pivotLookupLabel(CASH_TXN_KIND_LABELS, value);
}

export function cashDirectionLabel(value: string | null | undefined): string {
  return pivotLookupLabel(CASH_DIRECTION_LABELS, value);
}

export function expenseStatusLabel(value: string | null | undefined): string {
  return pivotLookupLabel(EXPENSE_STATUS_LABELS, value);
}

export function expenseSourceTypeLabel(value: string | null | undefined): string {
  return pivotLookupLabel(EXPENSE_SOURCE_TYPE_LABELS, value);
}

export function planAgentStatusLabel(value: string | null | undefined): string {
  return pivotLookupLabel(PLAN_AGENT_STATUS_LABELS, value);
}

export function expenseTypeLabel(value: string | null | undefined): string {
  return pivotLookupLabel(EXPENSE_TYPE_LABELS, value);
}

export function accessEntityTypeLabel(value: string | null | undefined): string {
  return pivotLookupLabel(ACCESS_ENTITY_TYPE_LABELS, value);
}

/** Spravochnik id/code/name → ko‘rinadigan nom (request/refusal/task type). */
export function clientRefDisplayLabel(
  raw: string | null | undefined,
  entries: PivotClientRefEntry[]
): string {
  const key = String(raw ?? "").trim();
  if (!key) return "";
  const lower = key.toLowerCase();
  for (const e of entries) {
    const name = e.name.trim();
    if (!name) continue;
    if (e.id.toLowerCase() === lower) return name;
    if ((e.code ?? "").trim().toLowerCase() === lower) return name;
    if (name.toLowerCase() === lower) return name;
  }
  return key;
}

export function legacyPaymentDisplayLabel(value: string | null | undefined): string {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  return (
    LEGACY_PAYMENT_DISPLAY_LABELS[raw] ??
    LEGACY_PAYMENT_DISPLAY_LABELS[raw.toLowerCase()] ??
    raw
  );
}

/**
 * To‘lov usuli grain/export yorlig‘i: katalog → sort_order (raqamli id) → legacy kod.
 * Katalogda yo‘q yolg‘iz raqam ko‘rsatilmaydi (xom `1` emas).
 */
export function resolvePivotPaymentMethodLabel(
  raw: string | null | undefined,
  pmEntries: PaymentMethodEntryDto[]
): string {
  const pmRaw = String(raw ?? "").trim();
  if (!pmRaw) return "";
  const fromCatalog = resolvePaymentMethodRefToLabel(pmRaw, pmEntries);
  if (fromCatalog && fromCatalog !== pmRaw) return fromCatalog;

  if (/^\d+$/.test(pmRaw)) {
    const n = Number(pmRaw);
    const bySort =
      pmEntries.find((e) => e.active !== false && e.sort_order === n) ??
      pmEntries.find((e) => e.sort_order === n);
    if (bySort?.name?.trim()) return bySort.name.trim();
  }

  const legacy = legacyPaymentDisplayLabel(pmRaw);
  if (legacy !== pmRaw) return legacy;

  if (/^\d+$/.test(pmRaw)) return "";
  return fromCatalog || pmRaw;
}
