/** AI intent keyword catalogs (pure). */
import type { AiIntentName, AiKind } from "./ai.types";

export type IntentSpec = { name: AiIntentName; kind: AiKind; keywords: string[] };

export const READ_INTENTS: IntentSpec[] = [
  {
    name: "overview",
    kind: "read",
    keywords: [
      "umumiy holat", "umumiy ma'lumot", "hamma narsa", "hammasi", "barchasi", "boshlang'ich holat",
      "сводка", "обзор", "общая картина", "всё", "все данные", "что происходит"
    ]
  },
  {
    name: "dashboard.stats",
    kind: "read",
    keywords: ["dashboard", "bugungi holat", "asosiy ko'rsatkich", "kpi", "статистика", "показатели"]
  },
  {
    name: "dashboard.finance",
    kind: "read",
    keywords: ["moliya holati", "moliyaviy", "finance", "финансы", "финансовое состояние"]
  },
  { name: "sales.by_agent", kind: "read", keywords: ["agent savdo", "agentlar savdo", "agent bo'yicha", "agentlar bo'yicha", "по агентам", "агенты продажи"] },
  { name: "sales.by_product", kind: "read", keywords: ["top mahsulot", "mahsulot savdosi", "mahsulotlar savdosi", "tovar savdosi", "продажи товаров", "топ товар", "по товарам"] },
  { name: "sales.by_client", kind: "read", keywords: ["mijoz savdosi", "mijozlar savdosi", "mijoz bo'yicha", "по клиентам", "продажи клиентов"] },
  { name: "sales.trend", kind: "read", keywords: ["dinamika", "trend", "kunlik savdo", "grafik", "динамика", "по дням", "график"] },
  { name: "sales.summary", kind: "read", keywords: ["savdo", "продаж", "оборот", "выручка", "tushum", "sotuv", "revenue"] },
  { name: "returns.list", kind: "read", keywords: ["vozvrat", "qaytim", "возврат", "возвраты"] },
  {
    name: "orders.detail",
    kind: "read",
    keywords: [
      "buyurtma tafsilot",
      "buyurtma tafsilotlari",
      "buyurtma haqida",
      "заказ деталь",
      "buyurtma raqami",
      "tafsilotlari"
    ]
  },
  {
    name: "returns.detail",
    kind: "read",
    keywords: [
      "qaytarish tafsilot",
      "qaytarish tafsiloti",
      "qaytirish tafsilot",
      "vozvrat tafsilot",
      "возврат деталь"
    ]
  },
  { name: "consignment.list", kind: "read", keywords: ["konsignatsiya", "консигнация", "konsignatsiya qarz", "qarz omborda"] },
  { name: "branch.stats", kind: "read", keywords: ["filial statistika", "filial bo'yicha", "филиал статистика", "branch"] },
  {
    name: "reports.visits",
    kind: "read",
    keywords: ["bozori ziyorat", "bozori ziyoratlar", "ziyoratlar", "vizity", "vizitlar", "visits"]
  },
  { name: "tabel.marks", kind: "read", keywords: ["tabel marks", "tabel mark", "davomat belgi", "otmetki", "отметки"] },
  { name: "tabel.list", kind: "read", keywords: ["tabel", "табель", "ish kunlari", "ish kun"] },
  { name: "kpi.plan", kind: "read", keywords: ["kpi", "plan-rasto", "reja bajarilishi", "plan vs", "кпи", "planni bajarish"] },
  { name: "price.matrix", kind: "read", keywords: ["narx matritsa", "narxlar ro'yxati", "цена матрица", "price matrix"] },
  { name: "inventory.turnover", kind: "read", keywords: ["ombor aylanishi", "sotuv aylanishi", "склад оборот", "turnover"] },
  {
    name: "stock.transfer",
    kind: "read",
    keywords: ["ombor transfer", "ombor o'tkazma", "transfer", "consignment-transfer", "o'tkazma"]
  },
  { name: "price.as-of", kind: "read", keywords: ["narx bo'yicha sana", "narx as_of", "narx sana bo'yicha", "цена на дату", "price as of"] },
  { name: "finance.receivables", kind: "read", keywords: ["qarz", "qarzdor", "долг", "должник", "дебитор", "задолженность", "receivable", "nasiya"] },
  {
    name: "finance.cashflow",
    kind: "read",
    keywords: [
      "pul oqimi",
      "kassa oqimi",
      "kassa oqimi hisoboti",
      "cash flow",
      "движение денег",
      "денежный поток",
      "дДС",
      "dds"
    ]
  },
  { name: "finance.pnl", kind: "read", keywords: ["foyda", "zarar", "прибыль", "убыток", "pnl", "rentabellik", "рентабельность"] },
  { name: "finance.expenses_summary", kind: "read", keywords: ["rasxod jami", "xarajat jami", "расходы итог", "сумма расходов"] },
  { name: "finance.expenses", kind: "read", keywords: ["rasxod", "xarajat", "расход", "затрат", "expense"] },
  { name: "finance.cash_desks", kind: "read", keywords: ["kassa", "касса", "кассы", "cash desk", "naqd qoldiq"] },
  { name: "orders.list", kind: "read", keywords: ["buyurtma", "заказ", "заказы", "order"] },
  {
    name: "payments.list",
    kind: "read",
    keywords: ["to'lov", "tolov", "tulov", "to'lovlar", "tolovlar", "платеж", "платёж", "оплата", "payment", "payments"]
  },
  { name: "clients.list", kind: "read", keywords: ["mijoz", "клиент", "клиенты", "client", "kontragent"] },
  { name: "products.list", kind: "read", keywords: ["mahsulot", "tovar", "товар", "nomenklatura", "product", "skular"] },
  { name: "stock.balances", kind: "read", keywords: ["ombor", "qoldiq", "склад", "остаток", "остатки", "stock", "zapas"] },
  { name: "staff.list", kind: "read", keywords: ["xodim", "сотрудник", "персонал", "foydalanuvchi", "пользовател", "staff", "ishchi"] },
  { name: "tasks.list", kind: "read", keywords: ["vazifa", "topshiriq", "задача", "задачи", "task"] },
  { name: "payroll.list", kind: "read", keywords: ["ish haqi", "maosh", "зарплата", "payroll", "avans", "аванс"] },
  {
    name: "help.capabilities",
    kind: "read",
    keywords: [
      "nima qila olasan",
      "yordam",
      "help",
      "imkoniyat",
      "что ты умеешь",
      "помощь",
      "qanday savol",
      "salom",
      "assalomu",
      "assalom",
      "hello",
      "привет",
      "здравствуй",
      "добрый день"
    ]
  }
];

export const WRITE_INTENTS: IntentSpec[] = [
  {
    name: "write.set_price",
    kind: "write",
    keywords: [
      "narxini", "narxni", "narx o'zgartir", "narxni o'zgartir", "narx belgila", "yangi narx",
      "цену", "цену измени", "изменить цену", "установить цену", "прайс"
    ]
  },
  {
    name: "write.create_employee",
    kind: "write",
    keywords: [
      "xodim qo'sh", "xodim qo'shish", "agent qo'sh", "agent qo'shish", "yangi agent", "yangi xodim",
      "operators qo'sh", "operator qo'sh", "ekspeditor qo'sh", "supervisor qo'sh",
      "добав сотрудник", "добавить агента", "новый агент", "создать сотрудника", "добавить сотрудника"
    ]
  },
  {
    name: "write.update_employee",
    kind: "write",
    keywords: [
      "xodimni o'zgartir", "agentni o'zgartir", "xodimni tahrirla", "agentni tahrirla",
      "agentni blokla", "xodimni blokla", "faolsizlantir", "faollashtir", "aktivlashtir",
      "изменить сотрудника", "заблокировать агента", "деактивировать"
    ]
  },
  {
    name: "write.create_client",
    kind: "write",
    keywords: [
      "mijoz qo'sh", "mijoz qo'shish", "yangi mijoz", "klient qo'sh", "mijoz yarat",
      "добавить клиента", "новый клиент", "создать клиента"
    ]
  },
  {
    name: "write.update_client",
    kind: "write",
    keywords: ["mijozni o'zgartir", "mijozni tahrirla", "klientni o'zgartir", "изменить клиента", "клиента измени"]
  },
  {
    name: "write.create_product",
    kind: "write",
    keywords: [
      "mahsulot qo'sh", "mahsulot qo'shish", "yangi mahsulot", "tovar qo'sh",
      "добавить товар", "новый товар", "создать товар"
    ]
  },
  {
    name: "write.update_settings",
    kind: "write",
    keywords: [
      "sozlamani o'zgartir",
      "sozlamasini o'zgartir",
      "sozlamalarni o'zgartir",
      "kompaniya sozlamasini",
      "kompaniya nomini",
      "sozlamani yangila",
      "изменить настройки",
      "настройки компании",
      "обновить настройки"
    ]
  },
  {
    name: "write.create_task",
    kind: "write",
    keywords: [
      "vazifa ber",
      "vazifa qo'sh",
      "vazifa:",
      "topshiriq ber",
      "topshiriq qo'sh",
      "vazifa yarat",
      "поставить задачу",
      "создать задачу",
      "добавить задачу"
    ]
  },
  {
    name: "write.update_product",
    kind: "write",
    keywords: [
      "mahsulotni o'zgartir",
      "mahsulotni tahrirla",
      "mahsulotni yangila",
      "tovarni o'zgartir",
      "mahsulot yangila",
      "изменить товар",
      "обновить товар",
      "tovarni yangila"
    ]
  },
  {
    name: "write.order_status",
    kind: "write",
    keywords: [
      "buyurtma holatini",
      "holatini",
      "buyurtmani o'zgartir",
      "zakaz status",
      "заказ статус",
      "изменить статус заказа",
      "buyurtma tasdiq",
      "tasdiqlandi",
      "buyurtma bekor",
      "order status",
      "order confirm"
    ]
  }
];

