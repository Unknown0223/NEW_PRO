import type { QuickPrompt } from "@/components/assistant/types";

export const QUICK_PROMPTS: QuickPrompt[] = [
  {
    text: "Общая сводка: продажи, долги, касса",
    short: "Общая сводка",
    group: "Общее",
    icon: "layout",
    tools: ["dashboard.stats", "sales.summary", "finance.receivables", "finance.cash_desks"]
  },
  { text: "Сколько продаж сегодня?", short: "Продажи сегодня", group: "Продажи", icon: "trend", tools: ["sales.summary"] },
  { text: "Статистика по филиалу", short: "Статистика филиала", group: "Продажи", icon: "trend", tools: ["branch.stats"] },
  {
    text: "Продажи за этот месяц и топ агентов",
    short: "Месяц + топ агентов",
    group: "Продажи",
    icon: "users",
    tools: ["sales.summary", "sales.by_agent"]
  },
  { text: "Список должников в Excel", short: "Должники · Excel", group: "Финансы", icon: "file", tools: ["finance.receivables"] },
  { text: "Платежи за последние 7 дней", short: "Платежи за 7 дней", group: "Финансы", icon: "wallet", tools: ["payments.list"] },
  { text: "Расходы и прибыль за этот месяц", short: "Расходы и прибыль", group: "Финансы", icon: "pie", tools: ["finance.expenses", "finance.pnl"] },
  { text: "Остатки на складе", short: "Остатки склада", group: "Склад", icon: "box", tools: ["stock.balances"] },
  { text: "Список агентов", short: "Агенты", group: "Команда", icon: "users", tools: ["staff.list"] },
  { text: "Зарплата за этот месяц", short: "Зарплата", group: "Команда", icon: "wallet", tools: ["payroll.list"] },
  { text: "Установи цену SKU-001 на 150000", short: "Обновить цену", group: "Действия", icon: "shield", tools: ["write.set_price"] },
  { text: "Статус заказов за сегодня", short: "Заказы", group: "Продажи", icon: "box", tools: ["orders.list"] },
  { text: "Отчёт по движению кассы", short: "Движение кассы", group: "Финансы", icon: "trend", tools: ["finance.cashflow"] }
];

export const PROMPT_GROUPS = ["Все", "Общее", "Продажи", "Финансы", "Склад", "Команда", "Действия"];

export const CAPABILITIES = [
  {
    title: "Анализ продаж",
    desc: "По периодам, товарам и агентам",
    icon: "trend",
    tone: "teal",
    question: "Продажи за этот месяц и топ агентов",
    tools: ["sales.summary", "sales.by_agent"]
  },
  {
    title: "Долги и платежи",
    desc: "Дебиторка, движение кассы, экспорт в Excel",
    icon: "wallet",
    tone: "blue",
    question: "Список должников в Excel",
    tools: ["finance.receivables"]
  },
  {
    title: "Склад и SKU",
    desc: "Остатки, минимальный порог, перемещения",
    icon: "box",
    tone: "amber",
    question: "Остатки на складе",
    tools: ["stock.balances"]
  },
  {
    title: "Безопасные действия",
    desc: "Запись только с подтверждением и аудитом",
    icon: "shield",
    tone: "violet",
    question: "Установи цену SKU-001 на 150000",
    tools: ["write.set_price"]
  }
];

export const SECTION_ACCESS = [
  { name: "Dashboard", icon: "layout", question: "Общая сводка: продажи, долги, касса", tools: ["dashboard.stats", "sales.summary"] },
  { name: "Продажи", icon: "trend", question: "Сколько продаж сегодня?", tools: ["sales.summary"] },
  { name: "Долги", icon: "wallet", question: "Список должников в Excel", tools: ["finance.receivables"] },
  { name: "Платежи", icon: "wallet", question: "Платежи за последние 7 дней", tools: ["payments.list"] },
  { name: "Расходы", icon: "pie", question: "Расходы и прибыль за этот месяц", tools: ["finance.expenses", "finance.pnl"] },
  { name: "Заказы", icon: "box", question: "Статус заказов за сегодня", tools: ["orders.list"] },
  { name: "Клиенты", icon: "users", question: "Список агентов", tools: ["staff.list"] },
  { name: "Склад", icon: "box", question: "Остатки на складе", tools: ["stock.balances"] },
  { name: "Зарплата", icon: "wallet", question: "Зарплата за этот месяц", tools: ["payroll.list"] }
];
