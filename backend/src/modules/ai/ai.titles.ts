/**
 * AI Assistant — savolga mos javob sarlavhasi (uz/ru).
 * Tool nomi emas, foydalanuvchi so‘ragan narsa chiqadi.
 */
import { tashkentToday } from "./ai.dates";
import { answerLocale, type AnswerLocale } from "./ai.locale";
import type { AiSlots } from "./ai.types";

const TOOL_UZ: Record<string, string> = {
  "dashboard.stats": "Bugungi holat",
  "dashboard.finance": "Moliya holati",
  "sales.summary": "Savdo yakuni",
  "sales.trend": "Savdo dinamikasi",
  "sales.by_agent": "Agentlar bo‘yicha savdo",
  "sales.by_product": "Mahsulotlar bo‘yicha savdo",
  "sales.by_client": "Mijozlar bo‘yicha savdo",
  "returns.list": "Vozvratlar",
  "finance.receivables": "Qarzdorlik",
  "finance.cashflow": "Pul oqimi",
  "finance.expenses": "Rasxodlar",
  "finance.expenses_summary": "Rasxod yakuni",
  "finance.pnl": "Foyda va zarar",
  "finance.cash_desks": "Kassalar",
  "orders.list": "Buyurtmalar",
  "orders.detail": "Buyurtma tafsilotlari",
  "payments.list": "To‘lovlar",
  "clients.list": "Mijozlar",
  "products.list": "Mahsulotlar",
  "stock.balances": "Ombor qoldig‘i",
  "staff.list": "Xodimlar",
  "tasks.list": "Vazifalar",
  "payroll.list": "Ish haqi",
  "branch.stats": "Filial statistikasi",
  "tabel.list": "Oylik tabel",
  "tabel.marks": "Davomat belgilari",
  "inventory.turnover": "Ombor aylanishi",
  "reports.visits": "Bozori ziyoratlar",
  "kpi.plan": "Reja bajarilishi",
  "price.matrix": "Narx matritsasi",
  "stock.transfer": "Ombor transfer",
  "consignment.list": "Konsignatsiya qarzlari",
  "returns.detail": "Qaytarish tafsiloti",
  "price.as-of": "Narx bo‘yicha sana"
};

const TOOL_RU: Record<string, string> = {
  "dashboard.stats": "Сегодняшнее состояние",
  "dashboard.finance": "Финансы",
  "sales.summary": "Итог продаж",
  "sales.trend": "Динамика продаж",
  "sales.by_agent": "Продажи по агентам",
  "sales.by_product": "Продажи по товарам",
  "sales.by_client": "Продажи по клиентам",
  "returns.list": "Возвраты",
  "finance.receivables": "Долги",
  "finance.cashflow": "Движение денег",
  "finance.expenses": "Расходы",
  "finance.expenses_summary": "Итог расходов",
  "finance.pnl": "Прибыль и убыток",
  "finance.cash_desks": "Кассы",
  "orders.list": "Заказы",
  "orders.detail": "Детали заказа",
  "payments.list": "Оплаты",
  "clients.list": "Клиенты",
  "products.list": "Товары",
  "stock.balances": "Остатки склада",
  "staff.list": "Сотрудники",
  "tasks.list": "Задачи",
  "payroll.list": "Зарплата",
  "branch.stats": "Статистика филиалов",
  "tabel.list": "Табель за месяц",
  "tabel.marks": "Отметки посещений",
  "inventory.turnover": "Оборот склада",
  "reports.visits": "Визиты",
  "kpi.plan": "Выполнение плана",
  "price.matrix": "Матрица цен",
  "stock.transfer": "Перемещение склада",
  "consignment.list": "Долги консигнации",
  "returns.detail": "Детали возврата",
  "price.as-of": "Цена на дату"
};

export function toolTitle(toolId: string, fallback: string, locale: AnswerLocale = answerLocale()): string {
  const map = locale === "ru" ? TOOL_RU : TOOL_UZ;
  return map[toolId] ?? fallback;
}

function isTodayPeriod(slots: Pick<AiSlots, "from" | "to">, today: string): boolean {
  return Boolean(slots.from && slots.from === slots.to && slots.from === today);
}

/** Savol + intent + davr → aniq sarlavha. */
export function questionAwareTitle(input: {
  intent: string;
  question: string;
  slots: Pick<AiSlots, "from" | "to">;
  fallback: string;
  today?: string;
}): string {
  const locale = answerLocale();
  const q = (input.question ?? "").toLowerCase();
  const today = input.today ?? tashkentToday();
  const todayish = /bugun|сегодня/.test(q) || isTodayPeriod(input.slots, today);

  if (input.intent === "sales.summary" || input.intent === "sales.trend") {
    if (locale === "ru") {
      if (/поступ|касс|оплат/.test(q) && todayish) return "Поступления сегодня";
      if (todayish) return "Продажи сегодня";
      if (/месяц/.test(q)) return "Продажи за месяц";
      return toolTitle("sales.summary", input.fallback, locale);
    }
    if (/pul tushdi|tushum|pul tush/.test(q) && todayish) return "Bugungi tushum";
    if (todayish) return "Bugungi savdo";
    if (/shu oy|bu oy/.test(q)) return "Shu oy savdosi";
    return toolTitle("sales.summary", input.fallback, locale);
  }

  if (input.intent === "stock.balances") {
    return locale === "ru" ? "Остатки склада" : "Ombor qoldig‘i";
  }
  if (input.intent === "finance.receivables") {
    return locale === "ru" ? "Должники" : "Qarzdorlar";
  }
  if (input.intent === "branch.stats") {
    return locale === "ru" ? "Статистика филиалов" : "Filial statistikasi";
  }
  if (input.intent === "dashboard.finance") {
    return locale === "ru" ? "Финансы" : "Moliya holati";
  }
  if (input.intent === "tabel.list") {
    return locale === "ru" ? "Табель за месяц" : "Oylik tabel";
  }

  return toolTitle(input.intent, input.fallback, locale);
}
