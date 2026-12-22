import type { QuickPrompt } from "@/components/assistant/types";

export const QUICK_PROMPTS: QuickPrompt[] = [
  {
    text: "Umumiy holat: savdo, qarz, kassa",
    short: "Umumiy holat",
    group: "Umumiy",
    icon: "layout",
    tools: ["dashboard.stats", "sales.summary", "finance.receivables", "finance.cash_desks"]
  },
  { text: "Bugun savdo qancha bo‘ldi?", short: "Bugungi savdo", group: "Savdo", icon: "trend", tools: ["sales.summary"] },
  { text: "Filial bo'yicha statistika", short: "Filial statistikasi", group: "Savdo", icon: "trend", tools: ["branch.stats"] },
  {
    text: "Shu oy savdo va top agentlar",
    short: "Oy savdosi + top agentlar",
    group: "Savdo",
    icon: "users",
    tools: ["sales.summary", "sales.by_agent"]
  },
  { text: "Qarzdorlar ro‘yxati Excelda", short: "Qarzdorlar · Excel", group: "Moliya", icon: "file", tools: ["finance.receivables"] },
  { text: "Oxirgi 7 kun to‘lovlar", short: "7 kunlik to‘lovlar", group: "Moliya", icon: "wallet", tools: ["payments.list"] },
  { text: "Rasxodlar va foyda shu oy", short: "Rasxod va foyda", group: "Moliya", icon: "pie", tools: ["finance.expenses", "finance.pnl"] },
  { text: "Ombordagi qoldiq", short: "Ombor qoldig‘i", group: "Ombor", icon: "box", tools: ["stock.balances"] },
  { text: "Agentlar ro‘yxati", short: "Agentlar", group: "Jamoa", icon: "users", tools: ["staff.list"] },
  { text: "Ish haqi shu oy", short: "Ish haqi", group: "Jamoa", icon: "wallet", tools: ["payroll.list"] },
  { text: "SKU-001 narxini 150000 qil", short: "Narxni yangilash", group: "Amallar", icon: "shield", tools: ["write.set_price"] },
  { text: "Bugungi buyurtmalar holati", short: "Buyurtmalar", group: "Savdo", icon: "box", tools: ["orders.list"] },
  { text: "Kassa oqimi hisoboti", short: "Kassa oqimi", group: "Moliya", icon: "trend", tools: ["finance.cashflow"] }
];

export const PROMPT_GROUPS = ["Barchasi", "Umumiy", "Savdo", "Moliya", "Ombor", "Jamoa", "Amallar"];

export const CAPABILITIES = [
  {
    title: "Savdo tahlili",
    desc: "Davrlar, mahsulotlar va agentlar kesimida",
    icon: "trend",
    tone: "teal",
    question: "Shu oy savdo va top agentlar",
    tools: ["sales.summary", "sales.by_agent"]
  },
  {
    title: "Qarz va to‘lovlar",
    desc: "Debitorlik, kassa oqimi, Excel eksport",
    icon: "wallet",
    tone: "blue",
    question: "Qarzdorlar ro‘yxati Excelda",
    tools: ["finance.receivables"]
  },
  {
    title: "Ombor va SKU",
    desc: "Qoldiqlar, minimal chegara, ko‘chirishlar",
    icon: "box",
    tone: "amber",
    question: "Ombordagi qoldiq",
    tools: ["stock.balances"]
  },
  {
    title: "Xavfsiz amallar",
    desc: "Yozish faqat tasdiq + audit bilan",
    icon: "shield",
    tone: "violet",
    question: "SKU-001 narxini 150000 qil",
    tools: ["write.set_price"]
  }
];

export const SECTION_ACCESS = [
  { name: "Dashboard", icon: "layout", question: "Umumiy holat: savdo, qarz, kassa", tools: ["dashboard.stats", "sales.summary"] },
  { name: "Savdo", icon: "trend", question: "Bugun savdo qancha bo‘ldi?", tools: ["sales.summary"] },
  { name: "Qarzlar", icon: "wallet", question: "Qarzdorlar ro‘yxati Excelda", tools: ["finance.receivables"] },
  { name: "To‘lovlar", icon: "wallet", question: "Oxirgi 7 kun to‘lovlar", tools: ["payments.list"] },
  { name: "Rasxodlar", icon: "pie", question: "Rasxodlar va foyda shu oy", tools: ["finance.expenses", "finance.pnl"] },
  { name: "Buyurtmalar", icon: "box", question: "Bugungi buyurtmalar holati", tools: ["orders.list"] },
  { name: "Mijozlar", icon: "users", question: "Agentlar ro‘yxati", tools: ["staff.list"] },
  { name: "Ombor", icon: "box", question: "Ombordagi qoldiq", tools: ["stock.balances"] },
  { name: "Ish haqi", icon: "wallet", question: "Ish haqi shu oy", tools: ["payroll.list"] }
];
