/** Nakladnoy eksport/preview API xato kodlari → foydalanuvchi matni (xom kod ko‘rsatilmaydi). */
const CODE_MESSAGES: Record<string, string> = {
  OrdersNotFound: "Некоторые заказы не найдены.",
  EmptyOrderIds: "Заказ не выбран.",
  TooManyOrders: "Выбрано слишком много заказов для одного файла.",
  NakladnoyTemplateMissing: "Шаблон Excel для этой накладной не найден на сервере.",
  InvalidNakladnoyTemplate: "Неизвестный шаблон накладной.",
  InvalidWarehouseLayout: "Этот шаблон склада недоступен в выбранном формате.",
  InvalidExpeditorLoadingLayout: "Этот шаблон загрузки недоступен в выбранном формате.",
  InvalidNakladnoyPreview: "Предпросмотр для выбранных параметров недоступен.",
  PreviewNotSupported: "Предпросмотр для этого шаблона не поддерживается."
};

export const NAKLADNOY_DEFAULT_ERROR = "Ошибка запроса";

export function nakladnoyApiErrorMessage(
  payload: { error?: string; message?: string } | null | undefined,
  fallback: string = NAKLADNOY_DEFAULT_ERROR
): string {
  const code = payload?.error?.trim();
  const message = payload?.message?.trim();
  const known = code ? CODE_MESSAGES[code] : undefined;
  if (known) return known;
  if (message) return message;
  return fallback;
}
