/**
 * AI Assistant — keyingi savollar katalogi (pure, ma’lumot).
 *
 * Har bir intent uchun tayyor savol variantlari. Mantiq `ai.followups.ts` da;
 * bu fayl faqat statik katalog — o‘zgartirish oson va test qilish arzon.
 */
import type { AiFollowUp } from "./ai.types";

export type FollowUpDef = {
  label: string;
  question: string;
  kind: AiFollowUp["kind"];
  icon?: string;
};

export const SALES: FollowUpDef[] = [
  {
    label: "Agentlar kesimida",
    question: "Shu oy savdo agentlar bo‘yicha",
    kind: "drilldown",
    icon: "users"
  },
  {
    label: "Top mahsulotlar",
    question: "Shu oy eng ko‘p sotilgan mahsulotlar",
    kind: "drilldown",
    icon: "box"
  },
  {
    label: "Mijozlar kesimida",
    question: "Shu oy savdo mijozlar bo‘yicha",
    kind: "drilldown",
    icon: "users"
  },
  {
    label: "Kunlik dinamika",
    question: "Oxirgi 30 kun savdo dinamikasi",
    kind: "drilldown",
    icon: "trend"
  },
  {
    label: "Kecha bilan solishtirish",
    question: "Kecha savdo qancha bo‘ldi?",
    kind: "drilldown",
    icon: "trend"
  }
];

export const GENERAL: FollowUpDef[] = [
  {
    label: "Bugungi savdo",
    question: "Bugun savdo qancha bo‘ldi?",
    kind: "drilldown",
    icon: "trend"
  },
  { label: "Qarzdorlar", question: "Qarzdorlar ro‘yxati", kind: "drilldown", icon: "wallet" },
  { label: "Ombor qoldig‘i", question: "Ombordagi qoldiq", kind: "drilldown", icon: "box" },
  { label: "Agentlar", question: "Agentlar ro‘yxati", kind: "drilldown", icon: "users" }
];

export const BY_INTENT: Record<string, FollowUpDef[]> = {
  overview: [
    {
      label: "Top agentlar",
      question: "Shu oy savdo agentlar bo‘yicha",
      kind: "drilldown",
      icon: "users"
    },
    { label: "Qarzdorlik", question: "Qarzdorlar ro‘yxati", kind: "drilldown", icon: "wallet" },
    {
      label: "Kassa qoldig‘i",
      question: "Kassalarda qancha pul bor?",
      kind: "drilldown",
      icon: "wallet"
    },
    { label: "Ombor", question: "Ombordagi qoldiq", kind: "drilldown", icon: "box" }
  ],
  "dashboard.stats": [
    {
      label: "Bugungi savdo tafsiloti",
      question: "Bugun savdo qancha bo‘ldi?",
      kind: "drilldown",
      icon: "trend"
    },
    { label: "Buyurtmalar", question: "Bugungi buyurtmalar", kind: "drilldown", icon: "box" },
    { label: "Qarzdorlar", question: "Qarzdorlar ro‘yxati", kind: "drilldown", icon: "wallet" }
  ],
  "sales.summary": SALES,
  "sales.trend": SALES,
  "sales.by_agent": SALES,
  "sales.by_product": SALES,
  "sales.by_client": SALES,
  "finance.receivables": [
    {
      label: "Eng katta qarzdorlar",
      question: "Eng katta qarzdorlar ro‘yxati",
      kind: "drilldown",
      icon: "wallet"
    },
    { label: "Kassa oqimi", question: "Kassa oqimi hisoboti", kind: "drilldown", icon: "trend" },
    { label: "To‘lovlar", question: "Oxirgi 7 kun to‘lovlar", kind: "drilldown", icon: "wallet" },
    {
      label: "Qarzni Excelda",
      question: "Qarzdorlar ro‘yxati Excelda",
      kind: "export",
      icon: "file"
    }
  ],
  "finance.cashflow": [
    {
      label: "Kassalar ro‘yxati",
      question: "Kassalarda qancha pul bor?",
      kind: "drilldown",
      icon: "wallet"
    },
    { label: "To‘lovlar", question: "Oxirgi 7 kun to‘lovlar", kind: "drilldown", icon: "wallet" },
    { label: "Rasxodlar", question: "Rasxodlar shu oy", kind: "drilldown", icon: "pie" }
  ],
  "finance.cash_desks": [
    { label: "Kassa oqimi", question: "Kassa oqimi hisoboti", kind: "drilldown", icon: "trend" },
    { label: "To‘lovlar", question: "Oxirgi 7 kun to‘lovlar", kind: "drilldown", icon: "wallet" }
  ],
  "finance.expenses": [
    { label: "Foyda / zarar", question: "Foyda va zarar shu oy", kind: "drilldown", icon: "pie" },
    { label: "Kassa oqimi", question: "Kassa oqimi hisoboti", kind: "drilldown", icon: "trend" },
    { label: "Savdo yakuni", question: "Shu oy savdo yakuni", kind: "drilldown", icon: "trend" }
  ],
  "finance.pnl": [
    { label: "Rasxodlar tafsiloti", question: "Rasxodlar shu oy", kind: "drilldown", icon: "pie" },
    { label: "Savdo yakuni", question: "Shu oy savdo yakuni", kind: "drilldown", icon: "trend" }
  ],
  "orders.list": [
    {
      label: "Kutilayotgan buyurtmalar",
      question: "Kutilmoqda holatidagi buyurtmalar",
      kind: "drilldown",
      icon: "box"
    },
    {
      label: "Bugungi buyurtmalar",
      question: "Bugungi buyurtmalar holati",
      kind: "drilldown",
      icon: "box"
    },
    {
      label: "Buyurtma tafsiloti",
      question: "Buyurtma #1 tafsilotlari",
      kind: "drilldown",
      icon: "file"
    }
  ],
  "payments.list": [
    {
      label: "Bugungi to‘lovlar",
      question: "Bugungi to‘lovlar",
      kind: "drilldown",
      icon: "wallet"
    },
    { label: "Qarzdorlar", question: "Qarzdorlar ro‘yxati", kind: "drilldown", icon: "wallet" },
    { label: "Kassa oqimi", question: "Kassa oqimi hisoboti", kind: "drilldown", icon: "trend" }
  ],
  "clients.list": [
    { label: "Qarzdorlar", question: "Qarzdorlar ro‘yxati", kind: "drilldown", icon: "wallet" },
    {
      label: "Mijoz savdosi",
      question: "Shu oy savdo mijozlar bo‘yicha",
      kind: "drilldown",
      icon: "trend"
    }
  ],
  "products.list": [
    { label: "Narx matritsasi", question: "Narx matritsasi", kind: "drilldown", icon: "file" },
    {
      label: "Top mahsulotlar",
      question: "Shu oy eng ko‘p sotilgan mahsulotlar",
      kind: "drilldown",
      icon: "trend"
    },
    { label: "Ombor qoldig‘i", question: "Ombordagi qoldiq", kind: "drilldown", icon: "box" }
  ],
  "stock.balances": [
    { label: "Ombor aylanishi", question: "Ombor aylanishi", kind: "drilldown", icon: "trend" },
    { label: "Narx matritsasi", question: "Narx matritsasi", kind: "drilldown", icon: "file" },
    {
      label: "Ombor transferlari",
      question: "Ombor transfer shu oy",
      kind: "drilldown",
      icon: "box"
    }
  ],
  "staff.list": [
    {
      label: "Agentlar savdosi",
      question: "Shu oy savdo agentlar bo‘yicha",
      kind: "drilldown",
      icon: "trend"
    },
    { label: "Ish haqi", question: "Ish haqi shu oy", kind: "drilldown", icon: "wallet" },
    { label: "Tabel", question: "Tabel shu oy", kind: "drilldown", icon: "file" }
  ],
  "tasks.list": [
    { label: "Bugungi vazifalar", question: "Bugungi vazifalar", kind: "drilldown", icon: "box" },
    { label: "Xodimlar", question: "Agentlar ro‘yxati", kind: "drilldown", icon: "users" },
    { label: "Vazifa yaratish", question: "Vazifa ber: omborni tekshir, kimga aziz", kind: "action", icon: "box" }
  ],
  "payroll.list": [
    { label: "Avanslar", question: "Avanslar shu oy", kind: "drilldown", icon: "wallet" },
    { label: "Xodimlar", question: "Agentlar ro‘yxati", kind: "drilldown", icon: "users" }
  ],
  "returns.list": [
    {
      label: "Konsignatsiya qarzlari",
      question: "Konsignatsiya qarzlari",
      kind: "drilldown",
      icon: "wallet"
    },
    { label: "Savdo yakuni", question: "Shu oy savdo yakuni", kind: "drilldown", icon: "trend" }
  ],
  "consignment.list": [
    { label: "Qarzdorlar", question: "Qarzdorlar ro‘yxati", kind: "drilldown", icon: "wallet" },
    { label: "Agentlar", question: "Agentlar ro‘yxati", kind: "drilldown", icon: "users" }
  ],
  "tabel.list": [
    {
      label: "Faol xodimlar",
      question: "Faol agentlar ro‘yxati",
      kind: "drilldown",
      icon: "users"
    },
    { label: "Ish haqi", question: "Ish haqi shu oy", kind: "drilldown", icon: "wallet" }
  ],
  "kpi.plan": [
    {
      label: "Top agentlar",
      question: "Shu oy savdo agentlar bo‘yicha",
      kind: "drilldown",
      icon: "users"
    },
    { label: "Savdo yakuni", question: "Shu oy savdo yakuni", kind: "drilldown", icon: "trend" }
  ],
  "inventory.turnover": [
    { label: "Ombor qoldig‘i", question: "Ombordagi qoldiq", kind: "drilldown", icon: "box" },
    { label: "Narx matritsasi", question: "Narx matritsasi", kind: "drilldown", icon: "file" }
  ],
  "price.matrix": [
    { label: "Ombor qoldig‘i", question: "Ombordagi qoldiq", kind: "drilldown", icon: "box" },
    {
      label: "Narxni yangilash",
      question: "SKU-001 narxini 150000 qil",
      kind: "action",
      icon: "shield"
    }
  ],
  "reports.visits": [
    { label: "Agentlar", question: "Agentlar ro‘yxati", kind: "drilldown", icon: "users" },
    { label: "Mijozlar", question: "Mijozlar ro‘yxati", kind: "drilldown", icon: "users" }
  ],
  "access.users": [
    { label: "Bloklanganlar", question: "Dostup ro‘yxati", kind: "drilldown", icon: "shield" },
    { label: "Agentlar", question: "Agentlar ro‘yxati", kind: "drilldown", icon: "users" },
    { label: "Ruxsat berish", question: "Azizga ombor ruxsatini ber", kind: "action", icon: "shield" }
  ],
  "write.update_access": [
    { label: "Dostup ro‘yxati", question: "Dostup ro‘yxati", kind: "drilldown", icon: "shield" },
    { label: "Xodimlar", question: "Agentlar ro‘yxati", kind: "drilldown", icon: "users" }
  ],
  "bonus.rules": [
    { label: "Faol qoidalar", question: "Bonus qoidalari", kind: "drilldown", icon: "sparkles" },
    { label: "Bonus sozlamalari", question: "Bonus qoidalari", kind: "drilldown", icon: "file" }
  ],
  "write.bonus_rule_active": [
    { label: "Bonus qoidalari", question: "Bonus qoidalari", kind: "drilldown", icon: "sparkles" }
  ],
  "write.delete_bonus_rule": [
    { label: "Bonus qoidalari", question: "Bonus qoidalari", kind: "drilldown", icon: "sparkles" }
  ],
  "write.create_task": [
    { label: "Vazifalar ro‘yxati", question: "Vazifalar ro‘yxati", kind: "drilldown", icon: "box" }
  ],
  "write.cancel_task": [
    { label: "Vazifalar ro‘yxati", question: "Vazifalar ro‘yxati", kind: "drilldown", icon: "box" }
  ],
  "help.capabilities": GENERAL,
  "export.table": GENERAL
};

export const GENERAL_CLARIFY: FollowUpDef[] = [
  {
    label: "Savdo va tushum",
    question: "Bugun savdo qancha bo‘ldi?",
    kind: "clarify",
    icon: "trend"
  },
  { label: "Qarzdorlik", question: "Qarzdorlar ro‘yxati", kind: "clarify", icon: "wallet" },
  { label: "Ombor qoldig‘i", question: "Ombordagi qoldiq", kind: "clarify", icon: "box" },
  { label: "Xodimlar", question: "Agentlar ro‘yxati", kind: "clarify", icon: "users" }
];

/** To‘ldirish uchun misollar — aniqlashtiruvchi variantlarda ishlatiladi. */
export const FIELD_EXAMPLES: Record<string, string> = {
  "mahsulot (sku yoki nom)": "SKU-001",
  "mahsulot (SKU yoki ID)": "SKU-001",
  sku: "SKU-001",
  "yangi narx": "150000",
  "xodim ismi": "Aziz",
  "xodim (login yoki F.I.SH)": "aziz",
  login: "aziz",
  "parol (kamida 8 belgi)": "parol12345",
  telefon: "+998901234567",
  "mijoz nomi": "Yangi MMC",
  "mijoz (nom yoki telefon)": "Yangi MMC",
  "hudud (viloyat)": "Toshkent",
  "koordinatalar (lat, long)": "41.31, 69.24",
  "mahsulot nomi": "Olma",
  "kategoriya ID": "5",
  "qaysi sozlama va yangi qiymat": "kompaniya nomi: Yangi MMC",
  "kimga (xodim)": "aziz",
  "buyurtma raqami (ID)": "#123",
  "yangi holat (tasdiqlandi, yuborildi, bekor qilindi va h.k.)": "tasdiqlandi",
  "qaysi maydonni o'zgartirmoqchisiz (nom, narx, o'lchov va h.k.)": "narx 150000",
  "savol mavzusi (savdo, qarz, mijoz, xodim va h.k.)": "savdo"
};
