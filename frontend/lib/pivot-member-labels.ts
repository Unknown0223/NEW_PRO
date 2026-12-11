import { ORDER_STATUS_LABELS } from "@/lib/order-status";
import { ORDER_TYPE_LABELS } from "@/lib/order-types";

/**
 * Pivot o‘lchov qiymatlari (filter / header) — tizim UI bilan bir xil ruscha yorliq.
 * Filtr qiymati API kodi bo‘lib qoladi (`new`); faqat ko‘rinish «Новый».
 * Dataset allaqachon nom bersa — map topilmasa xom matn qaytadi (idempotent).
 */
const FIELD_MEMBER_LABELS: Record<string, Record<string, string>> = {
  order_status: ORDER_STATUS_LABELS,
  status: {
    ...ORDER_STATUS_LABELS,
    draft: "Черновик",
    approved: "Утверждён",
    rejected: "Отклонён",
    done: "Выполнено",
    over: "Перевыполнение",
    warn: "Частично",
    pending: "Ожидается",
    off: "Выходной",
    no_plan: "Нет плана"
  },
  order_type: ORDER_TYPE_LABELS as Record<string, string>,
  payment_method: {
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
    bank_transfer: "Перечисление",
    "o‘tkazma": "Перечисление",
    otkazma: "Перечисление",
    tenge: "Тенге",
    boshqa: "Другое"
  },
  txn_kind: {
    client_payment: "Оплата клиента",
    client_expense: "Расход клиента",
    expense: "Расход",
    supplier_payment: "Оплата поставщику",
    payment: "Оплата клиента"
  },
  direction: {
    in: "Приход",
    out: "Расход"
  },
  source_type: {
    manual: "Вручную",
    payroll_advance: "Аванс",
    payroll_salary: "Зарплата",
    cash_handover: "Сдача кассы"
  },
  expense_type: {
    payroll_advance: "Аванс",
    payroll_salary: "Зарплата",
    cash_handover: "Сдача кассы"
  },
  entity_type: {
    user: "Пользователь",
    role: "Роль",
    access_bulk: "Массовое изменение",
    order: "Заказ",
    client: "Клиент",
    staff: "Сотрудник",
    warehouse: "Склад",
    tenant_settings: "Настройки"
  }
};

export function formatPivotMemberLabel(
  fieldId: string | undefined | null,
  value: string | number | null | undefined
): string {
  if (value == null) return "";
  const raw = String(value);
  if (!fieldId) return raw;
  const map = FIELD_MEMBER_LABELS[fieldId];
  if (map) {
    const mapped = map[raw] ?? map[raw.toLowerCase()];
    if (mapped) return mapped;
  }
  // Dataset odatda nom beradi; agar xom raqamli to‘lov id o‘tib qolsa — yashirish.
  if (
    (fieldId === "payment_method" || fieldId === "price_type" || fieldId === "price_type_ref") &&
    /^\d+$/.test(raw)
  ) {
    return "";
  }
  return raw;
}
