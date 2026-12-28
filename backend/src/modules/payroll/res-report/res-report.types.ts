/**
 * «РЕС» oylik ish haqi va kunlik savdo/kassa Excel hisoboti (NOYABR_2026 andozasi) turlari.
 * Standart 1 varaq: `<OY_YIL>` (to'g'ridan-to'g'ri qiymatlar); ixtiyoriy 6 varaq (`includeHelperSheets: true`).
 */

export type ResSheetNameMode = "month" | "fixed_noyabr";
export type ResDateMode = "prev_workday" | "today";

export type ResTelegramSettingsStored = {
  enabled: boolean;
  botToken: string;
  chatId: string;
  messageThreadId: number | null;
  sendHour: number;
  sendMinute: number;
  skipSunday: boolean;
  sheetNameMode: ResSheetNameMode;
  dateMode: ResDateMode;
  includeVacantSlots: boolean;
  includeHelperSheets: boolean;
  includeWebLink: boolean;
  shareTtlHours: number;
  publicWebUrl: string;
  shareTokenVersion: number;
  captionTemplate: string;
  lastSentDate: string | null;
  lastSentAt: string | null;
  lastError: string | null;
  lastMessageId: number | null;
};

export type ResTelegramSettingsDto = Omit<ResTelegramSettingsStored, "botToken"> & {
  hasBotToken: boolean;
  hasFallbackBotToken: boolean;
  hasFallbackChatId: boolean;
  hasFallbackPublicUrl: boolean;
  timezone: string;
};

export type ResTelegramSettingsPatch = {
  enabled?: boolean;
  botToken?: string;
  clearBotToken?: boolean;
  chatId?: string;
  messageThreadId?: number | null;
  sendHour?: number;
  sendMinute?: number;
  skipSunday?: boolean;
  sheetNameMode?: ResSheetNameMode;
  dateMode?: ResDateMode;
  includeVacantSlots?: boolean;
  includeHelperSheets?: boolean;
  includeWebLink?: boolean;
  shareTtlHours?: number;
  publicWebUrl?: string;
  captionTemplate?: string;
};

export type ResSalaryGrid = {
  fix: number;
  road: number;
  nollash: number;
  kpi: number[];
  totalKpi: number;
};

export type ResManualOverrides = {
  nollash: number | null;
  obshiy: number | null;
  dopBonus: number | null;
  uchrBonus: number | null;
};

export type ResExpeditorInfo = {
  userId: number | null;
  name: string;
  workedDays: number;
  fix: number;
  road: number;
  plan: number;
};

export type ResAgentRow = {
  slotId: number | null;
  userId: number | null;
  code: string;
  fullName: string;
  branch: string;
  isVacant: boolean;
  isDismissed: boolean;
  /** Indeks 0..30 = oyning 1..31-kuni. `null` = dam olish / kelajak kun (SUM hisoblamaydi). */
  dailyAttendance: Array<number | null>;
  workedDays: number;
  grid: ResSalaryGrid;
  /** Agentning aktiv KPI guruh nomlari (soni dinamik). */
  kpiNames: string[];
  /** Tasdiqlangan reja (so'm) — har bir KPI guruhi uchun. */
  kpiPlans: number[];
  /** Agentning umumiy mijoz bazasi (OKB). */
  okb: number;
  manual: ResManualOverrides;
  expeditor: ResExpeditorInfo | null;
};

export type ResSupervisorRow = {
  slotId: number | null;
  userId: number | null;
  code: string;
  fullName: string;
  branch: string;
  dailyAttendance: Array<number | null>;
  workedDays: number;
  grid: ResSalaryGrid;
  manual: ResManualOverrides;
};

export type ResTeamBlock = {
  key: string;
  region: string;
  branch: string;
  label: string;
  /** Jamoaning aktiv KPI ustun sarlavhalari (ajratuvchi qator + blok sarlavhasi). */
  kpiLabels: string[];
  agents: ResAgentRow[];
  supervisor: ResSupervisorRow;
};

export type ResSalesRow = {
  branch: string;
  /** `YYYY-MM-DD` (tenant timezone bo'yicha yetkazilgan sana). */
  dateYmd: string;
  /** `Заказ` | `Возврат с полки` | `Возврат с полки по заказу`. */
  orderType: string;
  clientCode: string;
  agentCode: string;
  category: string;
  productCode: string;
  priceType: string;
  /** Musbat summa (vazvratlar formula ichida `ABS(SUMIFS(...))` orqali ayiriladi). */
  amount: number;
  /** Agent/jamoa kesimida aniqlangan KPI guruh nomi. */
  kpiGroup: string;
  /** `SAVDO_PLAN!K` yordamchi ustun — birinchi `(agent, client)` zakaz qatori uchun 1. */
  isFirstActiveClientOrder: boolean;
};

export type ResDebtRow = {
  agentCode: string;
  /** Manfiy yoki 0 (asl fayl `Qarzdorlik` andozasi: `KASSA!G` `ABS(...)` oladi). */
  balance: number;
  branch: string;
};

export type ResKpiMatrixRow = {
  productCode: string;
  productName: string;
  groupName: string;
  /** Har bir `matrixBranches[i]` uchun mos KPI guruh nomi (bo'sh = yo'q). */
  kpiByBranch: Record<string, string>;
};

export type ResProgramPaymentRow = {
  branch: string;
  agentCode: string;
  amount: number;
  dateYmd: string;
};

export type ResCashDeskPaymentRow = {
  paymentType: string;
  branch: string;
  dateYmd: string;
  amount: number;
};

export type ResPlanBlock = {
  region: string;
  kpiHeaders: string[];
  teams: Array<{
    branch: string;
    agents: Array<{
      code: string;
      fullName: string;
      plans: number[];
    }>;
    supervisor: {
      code: string;
      fullName: string;
    };
  }>;
};

export type ResSummaryMetrics = {
  year: number;
  month: number;
  sheetName: string;
  reportDateYmd: string;
  planWorkDays: number;
  elapsedWorkDays: number;
  teamCount: number;
  agentCount: number;
  vacantCount: number;
  totalPlan: number;
  totalOrders: number;
  totalReturns: number;
  totalFact: number;
  factPct: number;
  totalKirim: number;
  totalPayroll: number;
  totalDeliveryPayroll: number;
  totalDebt: number;
  dailySales: number;
  dailyProgramCash: number;
  dailyCashDesk: number;
  salesRowCount: number;
  paymentRowCount: number;
};

export type ResReportData = {
  tenantId: number;
  tenantName: string;
  tenantSlug: string;
  timeZone: string;
  year: number;
  month: number;
  daysInMonth: number;
  reportDateYmd: string;
  mainSheetName: string;
  planWorkDays: number;
  elapsedWorkDays: number;
  /** Barcha aktiv filiallar (kanonik tartiblangan nomlar). */
  branches: string[];
  /** `SAVDO` jadvali uchun mahsulot kategoriyalari. */
  categories: string[];
  /** `SAVDO` jadvali uchun narx turlari (har bir kategoriya ostida). */
  priceTypes: string[];
  teams: ResTeamBlock[];
  salesRows: ResSalesRow[];
  debtRows: ResDebtRow[];
  matrixBranches: string[];
  kpiMatrix: ResKpiMatrixRow[];
  programPayments: ResProgramPaymentRow[];
  cashDeskPayments: ResCashDeskPaymentRow[];
  planBlocks: ResPlanBlock[];
  /** `KASSA` sheet `D3` sarlavhasi (naqd to'lov nomi, default `Naxt`). */
  cashPaymentLabel: string;
  generatedAtIso: string;
};

export type ResGenerateOptions = {
  year?: number;
  month?: number;
  reportDateYmd?: string;
  sheetNameMode?: ResSheetNameMode;
  includeVacantSlots?: boolean;
  includeHelperSheets?: boolean;
};

export type ResSendResult = {
  ok: boolean;
  filename: string;
  chatId: string;
  messageThreadId: number | null;
  messageId: number | null;
  summary: ResSummaryMetrics;
  skippedReason?: string;
  error?: string;
};
