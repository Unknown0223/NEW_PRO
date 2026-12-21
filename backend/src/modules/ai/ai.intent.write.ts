/**
 * AI Assistant — yozish intentlari katalogi (pure).
 *
 * `ai.intent.ts` dan ajratilgan: faqat kalit so‘zlar ro‘yxati. Mantiq va
 * skorlash `ai.intent.ts` da.
 */
import type { IntentSpec } from "./ai.intent";

export const WRITE_INTENTS: IntentSpec[] = [
  {
    name: "write.set_price",
    kind: "write",
    keywords: [
      "narxini",
      "narxni",
      "narx o'zgartir",
      "narxni o'zgartir",
      "narx belgila",
      "yangi narx",
      "цену",
      "цену измени",
      "изменить цену",
      "установить цену",
      "прайс"
    ]
  },
  {
    name: "write.create_employee",
    kind: "write",
    keywords: [
      "xodim qo'sh",
      "xodim qo'shish",
      "agent qo'sh",
      "agent qo'shish",
      "yangi agent",
      "yangi xodim",
      "operators qo'sh",
      "operator qo'sh",
      "ekspeditor qo'sh",
      "supervisor qo'sh",
      "добав сотрудник",
      "добавить агента",
      "новый агент",
      "создать сотрудника",
      "добавить сотрудника"
    ]
  },
  {
    name: "write.update_employee",
    kind: "write",
    keywords: [
      "xodimni o'zgartir",
      "agentni o'zgartir",
      "xodimni tahrirla",
      "agentni tahrirla",
      "agentni blokla",
      "xodimni blokla",
      "faolsizlantir",
      "faollashtir",
      "aktivlashtir",
      "изменить сотрудника",
      "заблокировать агента",
      "деактивировать"
    ]
  },
  {
    name: "write.create_client",
    kind: "write",
    keywords: [
      "mijoz qo'sh",
      "mijoz qo'shish",
      "yangi mijoz",
      "klient qo'sh",
      "mijoz yarat",
      "добавить клиента",
      "новый клиент",
      "создать клиента"
    ]
  },
  {
    name: "write.update_client",
    kind: "write",
    keywords: [
      "mijozni o'zgartir",
      "mijozni tahrirla",
      "klientni o'zgartir",
      "изменить клиента",
      "клиента измени"
    ]
  },
  {
    name: "write.create_product",
    kind: "write",
    keywords: [
      "mahsulot qo'sh",
      "mahsulot qo'shish",
      "yangi mahsulot",
      "tovar qo'sh",
      "добавить товар",
      "новый товар",
      "создать товар"
    ]
  },
  {
    name: "write.update_settings",
    kind: "write",
    keywords: [
      "sozlamani o'zgartir",
      "sozlamalarni o'zgartir",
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
      "buyurtmani o'zgartir",
      "zakaz status",
      "заказ статус",
      "изменить статус заказа",
      "buyurtma tasdiq",
      "buyurtma bekor",
      "buyurtmani bekor qil",
      "zakazni bekor qil",
      "order status",
      "order confirm"
    ]
  },
  {
    name: "write.update_access",
    kind: "write",
    keywords: [
      "ruxsat ber",
      "ruxsatni ber",
      "ruxsatni ol",
      "ruxsat",
      "rol ber",
      "rolni o'zgartir",
      "dostupni o'zgartir",
      "dostup ber",
      "blokla dostup",
      "foydalanuvchini blokla",
      "доступ измени",
      "права дай",
      "права измени",
      "выдай доступ",
      "заблокируй пользователя",
      "access change"
    ]
  },
  {
    name: "write.bonus_rule_active",
    kind: "write",
    keywords: [
      "bonusni yoq",
      "bonusni yoqib",
      "bonus qoidasini yoq",
      "bonusni faollashtir",
      "bonusni to'xtat",
      "bonus qoidasini to'xtat",
      "bonus qoidasini faollashtir",
      "qoidasini yoq",
      "qoidasini to'xtat",
      "qoidani yoq",
      "qoidani to'xtat",
      "bonus off",
      "bonus on",
      "бонус включи",
      "бонус выключи",
      "бонус активируй"
    ]
  },
  {
    name: "write.delete_bonus_rule",
    kind: "write",
    keywords: [
      "bonus qoidasini o'chir",
      "bonusni o'chir",
      "qoidasini o'chir",
      "qoidani o'chir",
      "bonus qoidasini olib tashla",
      "bonus qoidasini arxivla",
      "удали бонус",
      "удалить бонус",
      "удали правило бонуса"
    ]
  },
  {
    name: "write.cancel_task",
    kind: "write",
    keywords: [
      "vazifani bekor qil",
      "topshiriqni bekor qil",
      "vazifani o'chir",
      "topshiriqni o'chir",
      "vazifa bekor",
      "ni bekor qil",
      "bekor qilinsin",
      "ni o'chir",
      "задачу отмени",
      "отмени задачу",
      "отменить задачу",
      "cancel task"
    ]
  }
];
