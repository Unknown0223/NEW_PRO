/**
 * AI Assistant — ustun, bo‘lim va yacheyka yorliqlari (uz/ru).
 * Xom API kaliti foydalanuvchiga chiqmaydi.
 */
import { answerLocale, type AnswerLocale } from "./ai.locale";

export const HIDDEN_COLUMN_KEYS = new Set([
  "branch_key",
  "user_id",
  "product_id",
  "client_id",
  "agent_id",
  "supervisor_user_id",
  "cells",
  "login",
  "code",
  "password",
  "days",
  "locked",
  "month"
]);

const UZ: Record<string, string> = {
  id: "ID",
  number: "Raqam",
  name: "Nomi",
  client_name: "Mijoz",
  client_legal_name: "Yuridik nom",
  client_code: "Mijoz kodi",
  agent_name: "Agent",
  expeditor_name: "Ekspeditor",
  user_name: "Xodim",
  product_name: "Mahsulot",
  category_name: "Kategoriya",
  fio: "F.I.SH",
  role: "Rol",
  status: "Holat",
  phone: "Telefon",
  sku: "SKU",
  qty: "Miqdor",
  quantity: "Miqdor",
  price: "Narx",
  amount: "Summa",
  sum: "Summa",
  total_sum: "Summa",
  outstanding: "Qarz",
  balance: "Balans",
  debt: "Qarz",
  revenue: "Tushum",
  date: "Sana",
  created_at: "Sana",
  paid_at: "To‘lov sanasi",
  payment_type: "To‘lov turi",
  cash_desk_name: "Kassa",
  category: "Kategoriya",
  is_active: "Faol",
  expense_type: "Rasxod turi",
  expense_date: "Sana",
  order_count: "Buyurtma",
  orders: "Buyurtma",
  total_orders: "Buyurtma",
  payment_sum: "To‘lov",
  return_amount: "Vozvrat",
  net_revenue: "Sof tushum",
  warehouse_name: "Ombor",
  unit: "O‘lchov",
  branch: "Filial",
  fact: "Fakt",
  visited: "Tashrif",
  planned_visits: "Reja tashrif",
  akb: "AKB",
  volume: "Hajm",
  worked_days: "Ishlangan kun",
  absent_days: "Kelmagan kun",
  slot_left_at: "Chiqish sanasi",
  late_minutes: "Kechikish (daq)",
  overtime_hours: "Qo‘shimcha soat",
  beginning_stock: "Boshlang‘ich qoldiq",
  incoming_receipt: "Kirim",
  sale_out: "Sotuv chiqimi",
  ending_stock: "Yakuniy qoldiq",
  correction_plus: "Tuzatish (+)",
  correction_minus: "Tuzatish (−)",
  available: "Mavjud",
  plan_sum: "Reja",
  fact_sum: "Fakt",
  avg_order_sum: "O‘rtacha buyurtma",
  clients_count: "Mijozlar",
  execution_pct: "Bajarilish %",
  percent: "Foiz",
  title: "Sarlavha",
  check_in: "Kelish",
  check_out: "Ketish",
  visit_date: "Tashrif sanasi",
  from_warehouse: "Qayerdan",
  to_warehouse: "Qayerga",
  currency: "Valyuta",
  price_type: "Narx turi",
  direction: "Yo‘nalish",
  assignee_name: "Mas’ul",
  due_at: "Muddat",
  priority: "Muhimlik"
};

const RU: Record<string, string> = {
  id: "ID",
  number: "Номер",
  name: "Название",
  client_name: "Клиент",
  client_legal_name: "Юр. название",
  agent_name: "Агент",
  expeditor_name: "Экспедитор",
  user_name: "Сотрудник",
  product_name: "Товар",
  category_name: "Категория",
  fio: "Ф.И.О.",
  role: "Роль",
  status: "Статус",
  phone: "Телефон",
  sku: "SKU",
  qty: "Кол-во",
  quantity: "Кол-во",
  price: "Цена",
  amount: "Сумма",
  sum: "Сумма",
  total_sum: "Сумма",
  outstanding: "Долг",
  balance: "Баланс",
  debt: "Долг",
  revenue: "Выручка",
  date: "Дата",
  created_at: "Дата",
  paid_at: "Дата оплаты",
  payment_type: "Тип оплаты",
  cash_desk_name: "Касса",
  category: "Категория",
  is_active: "Активен",
  expense_type: "Тип расхода",
  expense_date: "Дата",
  order_count: "Заказы",
  orders: "Заказы",
  total_orders: "Заказы",
  payment_sum: "Оплата",
  return_amount: "Возврат",
  net_revenue: "Чистая выручка",
  warehouse_name: "Склад",
  unit: "Ед.",
  branch: "Филиал",
  fact: "Факт",
  visited: "Визиты",
  planned_visits: "План визитов",
  akb: "АКБ",
  volume: "Объём",
  worked_days: "Отработано дней",
  absent_days: "Пропуски",
  slot_left_at: "Дата выхода",
  beginning_stock: "Остаток на начало",
  incoming_receipt: "Приход",
  sale_out: "Продажа",
  ending_stock: "Остаток на конец",
  correction_plus: "Коррекция (+)",
  available: "Доступно",
  plan_sum: "План",
  fact_sum: "Факт",
  avg_order_sum: "Средний заказ",
  clients_count: "Клиенты",
  execution_pct: "Выполнение %",
  title: "Название",
  visit_date: "Дата визита",
  currency: "Валюта",
  direction: "Направление"
};

const DOMAIN_UZ: Record<string, string> = {
  dashboard: "Boshqaruv",
  sales: "Savdo",
  finance: "Moliya",
  orders: "Buyurtma",
  payments: "To‘lov",
  clients: "Mijoz",
  products: "Mahsulot",
  stock: "Ombor",
  staff: "Xodim",
  tasks: "Vazifa",
  payroll: "Ish haqi",
  settings: "Sozlama",
  system: "Tizim"
};

const DOMAIN_RU: Record<string, string> = {
  dashboard: "Дашборд",
  sales: "Продажи",
  finance: "Финансы",
  orders: "Заказы",
  payments: "Оплаты",
  clients: "Клиенты",
  products: "Товары",
  stock: "Склад",
  staff: "Сотрудники",
  tasks: "Задачи",
  payroll: "Зарплата",
  settings: "Настройки",
  system: "Система"
};

const ROLE_UZ: Record<string, string> = {
  agent: "Agent",
  supervisor: "Supervayzer",
  operator: "Operator",
  expeditor: "Ekspeditor",
  collector: "Inkassator",
  auditor: "Auditor",
  skladchik: "Omborchi",
  admin: "Admin"
};

const ROLE_RU: Record<string, string> = {
  agent: "Агент",
  supervisor: "Супервайзер",
  operator: "Оператор",
  expeditor: "Экспедитор",
  collector: "Инкассатор",
  auditor: "Аудитор",
  skladchik: "Кладовщик",
  admin: "Админ"
};

export function columnLabelFor(key: string, locale: AnswerLocale = answerLocale()): string {
  const map = locale === "ru" ? RU : UZ;
  if (map[key]) return map[key]!;
  return locale === "ru" ? "Показатель" : "Ko‘rsatkich";
}

export function domainLabel(domain: string, locale: AnswerLocale = answerLocale()): string {
  const map = locale === "ru" ? DOMAIN_RU : DOMAIN_UZ;
  return map[domain] ?? (locale === "ru" ? "Раздел" : "Bo‘lim");
}

export function displayCellValue(key: string, text: string, locale: AnswerLocale = answerLocale()): string {
  if (key === "role") {
    const map = locale === "ru" ? ROLE_RU : ROLE_UZ;
    return map[text.toLowerCase()] ?? text;
  }
  return text;
}

export function chrome(locale: AnswerLocale = answerLocale()) {
  if (locale === "ru") {
    return {
      empty: "Записи не найдены",
      emptyFor: (title: string) => `По запросу «${title}» ничего не найдено`,
      rows: (n: number) => `${n} записей`,
      metric: "Показатель",
      value: "Значение",
      yes: "Да",
      no: "Нет",
      deniedTitle: "Нет доступа",
      deniedLine: "Нет прав на эту команду",
      errorTitle: "Ошибка",
      errorLine: "Ошибка при выполнении команды",
      elapsed: (ms: number) => `Затрачено: ${ms} мс`,
      helpTitle: "Здравствуйте! Я помощник SALEC AI",
      helpLead: "Спросите в рамках ваших прав доступа.",
      clarifyTitle: "Нужно уточнение",
      clarifyLead: "Уточните тему вопроса (продажи, долг, клиент, сотрудник…).",
      orderIdAsk: "Укажите номер заказа.",
      returnIdAsk: "Укажите номер возврата.",
      examplePrefix: "Например",
      capsTitle: "Возможности",
      capsSummary: (n: number) => `${n} разрешённых действий`,
      capsCols: ["Раздел", "Действие"] as [string, string],
      previewCap: (n: number) => `В чате показано ${n} строк — полная таблица в Excel.`,
      unknownCol: "Показатель"
    };
  }
  return {
    empty: "Yozuv topilmadi",
    emptyFor: (title: string) => `«${title}» bo‘yicha yozuv topilmadi`,
    rows: (n: number) => `${n} ta yozuv`,
    metric: "Ko‘rsatkich",
    value: "Qiymat",
    yes: "Ha",
    no: "Yo‘q",
    deniedTitle: "Ruxsat yo‘q",
    deniedLine: "Ushbu buyruqni bajarishga ruxsat yo‘q",
    errorTitle: "Xatolik",
    errorLine: "Buyruq bajarishda xatolik yuz berdi",
    elapsed: (ms: number) => `Sarflangan vaqt: ${ms} ms`,
    helpTitle: "Salom! Men SALEC AI yordamchisiman",
    helpLead: "Ruxsatingiz doirasidagi ma’lumotlar bo‘yicha savol bering.",
    clarifyTitle: "Aniqlashtirish kerak",
    clarifyLead: "Savol mavzusini aniqlashtiring (savdo, qarz, mijoz, xodim…).",
    orderIdAsk: "Buyurtma raqamini yozing.",
    returnIdAsk: "Qaytarish raqamini yozing.",
    examplePrefix: "Masalan",
    capsTitle: "Imkoniyatlar",
    capsSummary: (n: number) => `${n} ta ruxsat berilgan amal`,
    capsCols: ["Bo‘lim", "Amal"] as [string, string],
    previewCap: (n: number) => `Chatda ${n} qator ko‘rsatildi — to‘liq jadval Excelda.`,
    unknownCol: "Ko‘rsatkich"
  };
}
