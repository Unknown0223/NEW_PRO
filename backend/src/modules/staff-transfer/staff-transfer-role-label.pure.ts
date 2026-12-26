const ROLE_RU: Record<string, string> = {
  admin: "Администратор",
  operator: "Оператор",
  supervisor: "Супервайзер",
  director: "Директор",
  sales_director: "Директор по продажам",
  manager: "Менеджер",
  regional_manager: "Региональный менеджер",
  accountant: "Бухгалтер",
  warehouse_manager: "Заведующий складом",
  agent: "Агент",
  expeditor: "Экспедитор",
  collector: "Инкассатор",
  cashier: "Кассир",
  skladchik: "Складчик",
  warehouse: "Складчик",
  auditor: "Аудитор",
  merchandiser: "Мерчендайзер",
  hr: "HR (кадры)"
};

/** Bildirishnoma va tarix uchun rol kalitini ruscha nomga aylantiradi. */
export function staffTransferRoleLabel(role: string | null | undefined): string {
  const key = (role ?? "").trim().toLowerCase();
  if (!key) return "—";
  return ROLE_RU[key] ?? role!.trim();
}

/** Bildirishnomada sana: kun.oy.yil. */
export function formatStaffTransferDateRu(value: Date): string {
  const day = String(value.getUTCDate()).padStart(2, "0");
  const month = String(value.getUTCMonth() + 1).padStart(2, "0");
  return `${day}.${month}.${value.getUTCFullYear()}`;
}
