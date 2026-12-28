export type ResSettings = {
  enabled: boolean;
  chatId: string;
  messageThreadId: number | null;
  sendHour: number;
  sendMinute: number;
  skipSunday: boolean;
  sheetNameMode: "month" | "fixed_noyabr";
  dateMode: "prev_workday" | "today";
  includeVacantSlots: boolean;
  includeHelperSheets: boolean;
  includeWebLink: boolean;
  shareTtlHours: number;
  publicWebUrl: string;
  shareTokenVersion: number;
  hasFallbackPublicUrl: boolean;
  captionTemplate: string;
  hasBotToken: boolean;
  hasFallbackBotToken: boolean;
  hasFallbackChatId: boolean;
  timezone: string;
  lastSentDate: string | null;
  lastSentAt: string | null;
  lastError: string | null;
};

export type FormState = {
  enabled: boolean;
  botToken: string;
  clearBotToken: boolean;
  chatId: string;
  messageThreadId: string;
  time: string;
  skipSunday: boolean;
  sheetNameMode: "month" | "fixed_noyabr";
  dateMode: "prev_workday" | "today";
  includeVacantSlots: boolean;
  includeHelperSheets: boolean;
  includeWebLink: boolean;
  shareTtlHours: number;
  publicWebUrl: string;
  captionTemplate: string;
};

export const pad2 = (n: number) => String(n).padStart(2, "0");

export function defaultYesterdayYmd(): string {
  const d = new Date();
  d.setDate(d.getDate() - (d.getDay() === 1 ? 2 : 1));
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function emptyResReportForm(): FormState {
  return {
    enabled: false,
    botToken: "",
    clearBotToken: false,
    chatId: "",
    messageThreadId: "",
    time: "08:30",
    skipSunday: true,
    sheetNameMode: "month",
    dateMode: "prev_workday",
    includeVacantSlots: true,
    includeHelperSheets: false,
    includeWebLink: true,
    shareTtlHours: 168,
    publicWebUrl: "",
    captionTemplate: ""
  };
}

export function formFromResSettings(data: ResSettings): FormState {
  return {
    enabled: data.enabled,
    botToken: "",
    clearBotToken: false,
    chatId: data.chatId,
    messageThreadId: data.messageThreadId != null ? String(data.messageThreadId) : "",
    time: `${pad2(data.sendHour)}:${pad2(data.sendMinute)}`,
    skipSunday: data.skipSunday,
    sheetNameMode: data.sheetNameMode,
    dateMode: data.dateMode,
    includeVacantSlots: data.includeVacantSlots,
    includeHelperSheets: data.includeHelperSheets,
    includeWebLink: data.includeWebLink,
    shareTtlHours: data.shareTtlHours,
    publicWebUrl: data.publicWebUrl,
    captionTemplate: data.captionTemplate
  };
}

export function buildResReportSettingsPatch(form: FormState) {
  const [hh, mm] = form.time.split(":").map(Number);
  const tid = form.messageThreadId.trim();
  return {
    enabled: form.enabled,
    ...(form.clearBotToken ? { clearBotToken: true } : form.botToken.trim() ? { botToken: form.botToken.trim() } : {}),
    chatId: form.chatId.trim(),
    messageThreadId: tid && /^\d+$/.test(tid) ? Number(tid) : null,
    sendHour: Number.isFinite(hh) ? hh : 8,
    sendMinute: Number.isFinite(mm) ? mm : 30,
    skipSunday: form.skipSunday,
    sheetNameMode: form.sheetNameMode,
    dateMode: form.dateMode,
    includeVacantSlots: form.includeVacantSlots,
    includeHelperSheets: form.includeHelperSheets,
    includeWebLink: form.includeWebLink,
    shareTtlHours: form.shareTtlHours,
    publicWebUrl: form.publicWebUrl.trim(),
    captionTemplate: form.captionTemplate.trim()
  };
}
