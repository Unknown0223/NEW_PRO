import type { LucideIcon } from "lucide-react";
import { Bot, Camera, Clock, FileCheck2, MapPin, PenLine, ShieldCheck, Smartphone, Video } from "lucide-react";

/**
 * Полная модель статусов посещаемости (15 статусов HR Hub + TabelERP).
 */
export type AttendanceStatus =
  | "worked"
  | "late"
  | "early_leave"
  | "half_day"
  | "absent"
  | "excused_absent"
  | "vacation"
  | "unpaid_leave"
  | "sick"
  | "holiday"
  | "trip"
  | "overtime"
  | "weekend_work"
  | "remote"
  | "not_started";

export type Source =
  | "manual"
  | "gps"
  | "mobile_login"
  | "auto"
  | "mobile_photo"
  | "mobile_video"
  | "kiosk"
  | "terminal"
  | "request";

/** Легенда / порядок статусов. */
export const ATTENDANCE_STATUSES: AttendanceStatus[] = [
  "absent",
  "half_day",
  "worked",
  "late",
  "early_leave",
  "holiday",
  "vacation",
  "unpaid_leave",
  "sick",
  "trip",
  "overtime",
  "weekend_work",
  "remote",
  "excused_absent",
  "not_started"
];

/** «Рабочие» значения для быстрого выбора 0 / 0.5 / 1. */
export const WORK_VALUES = [0, 0.5, 1] as const;
export type WorkValue = (typeof WORK_VALUES)[number];

export const WORK_STATUS_BY_VALUE: Record<string, AttendanceStatus> = {
  "0": "absent",
  "0.5": "half_day",
  "1": "worked"
};

/** Специальные статусы (не рабочее значение). */
export const SPECIAL_STATUSES: AttendanceStatus[] = [
  "holiday",
  "vacation",
  "unpaid_leave",
  "sick",
  "trip",
  "late",
  "early_leave",
  "overtime",
  "weekend_work",
  "remote",
  "excused_absent"
];

/** Вклад статуса в «Итого». */
export function statusWorkValue(s: AttendanceStatus): number {
  if (s === "worked" || s === "late" || s === "trip" || s === "overtime" || s === "weekend_work" || s === "remote") return 1;
  if (s === "half_day" || s === "early_leave") return 0.5;
  return 0;
}

export function isWorkStatus(s: AttendanceStatus): boolean {
  return s === "worked" || s === "half_day" || s === "absent";
}

/** Форматирование дробного «Итого» (0.5 → «0.5», 3 → «3»). */
export function fmtTotal(t: number): string {
  return t % 1 ? t.toFixed(1) : String(t);
}

/** Kechikish, erta ketish va qo‘shimcha soat — katak sarlavhasi. */
export function cellTimeHint(cell: {
  late_minutes?: number;
  late_excused?: boolean;
  early_leave_minutes?: number;
  overtime_minutes?: number;
  worked_minutes?: number;
}): string {
  const parts: string[] = [];
  if ((cell.late_minutes ?? 0) > 0) {
    parts.push(`опоздание ${cell.late_minutes} мин${cell.late_excused ? " · прощено" : ""}`);
  }
  if ((cell.early_leave_minutes ?? 0) > 0) parts.push(`ранний уход ${cell.early_leave_minutes} мин`);
  if ((cell.overtime_minutes ?? 0) > 0) parts.push(`переработка ${cell.overtime_minutes} мин`);
  if ((cell.worked_minutes ?? 0) > 0) parts.push(`на месте ${cell.worked_minutes} мин`);
  return parts.join("\n");
}

/** Роли, которым backend разрешает редактировать табель (ADMIN_AND_OPERATOR_LIKE_ROLES). */
export const TIMESHEET_EDIT_ROLES = new Set([
  "admin",
  "operator",
  "director",
  "sales_director",
  "manager",
  "regional_manager",
  "accountant",
  "warehouse_manager",
  "hr"
]);

export function canEditTimesheet(role: string | null | undefined): boolean {
  return Boolean(role && TIMESHEET_EDIT_ROLES.has(role));
}

export type TimesheetCell = {
  day: number;
  date: string;
  status: AttendanceStatus;
  source: Source;
  /** Avtomatik holat sababi (agent kunlik normasi). */
  comment?: string;
  net_sales?: number;
  norm?: number;
  late_minutes?: number;
  late_excused?: boolean;
  early_leave_minutes?: number;
  worked_minutes?: number;
  overtime_minutes?: number;
  first_in_at?: string | null;
  last_out_at?: string | null;
};

export type TimesheetRow = {
  user_id: number;
  fio: string;
  role: string;
  login: string;
  /** Smart KOD */
  code?: string | null;
  /** Филиал */
  branch?: string | null;
  /** Направление */
  direction?: string | null;
  supervisor_user_id?: number | null;
  worked_days: number;
  absent_days: number;
  late_minutes?: number;
  late_unexcused_days?: number;
  early_leave_minutes?: number;
  overtime_hours?: number;
  cells: TimesheetCell[];
  /** Slotdan chiqish sanasi — shu kundan keyin tahrir bloklangan. */
  slot_left_at?: string | null;
  /** Oy ichida slotdan chiqqan (jamoa pastida, qizil). */
  is_departed?: boolean;
};

/** Chiqish sanasidan keyingi kunmi. */
export function isAfterSlotLeave(row: TimesheetRow, date: string): boolean {
  const left = row.slot_left_at;
  return Boolean(left && date > left);
}

export type StatusMeta = {
  /** Числовой код (0 / 0.5 / 1 / 2..5) — для экспорта и подсказок. */
  code: string;
  /** Буква/символ в ячейке. */
  short: string;
  /** Полное русское название. */
  label: string;
  /** HEX-цвет (для инлайновых стилей спец-статусов). */
  color: string;
  /** Цвет точки в легенде. */
  dot: string;
  /** Классы для ячейки таблицы. */
  cell: string;
  /** Классы для активной кнопки-чипа выбора статуса. */
  chipActive: string;
};

export const STATUS_META: Record<AttendanceStatus, StatusMeta> = {
  // Цвета ячеек соответствуют прототипу TabelERP (ZIP):
  //  1 — сплошной teal, 0.5 — светлый teal, 0 — серый (НЕ teal!),
  //  спец-статусы — сплошные цвета (синий / жёлтый / оранжевый / фиолетовый).
  worked: {
    code: "1",
    short: "1",
    label: "Работал",
    color: "#0e8c7a",
    // Фиксированный фирменный teal (ZIP brand-600) — не зависит от палитры SALEC.
    dot: "bg-[#0e8c7a]",
    cell: "bg-[#0e8c7a] text-white",
    chipActive: "bg-[#0e8c7a] text-white border-[#0e8c7a]"
  },
  half_day: {
    code: "0.5",
    short: "0.5",
    label: "Полдня",
    color: "#5eead4",
    dot: "bg-[color-mix(in_srgb,var(--salec-color-status-success)_55%,white)]",
    cell: "bg-[#99f6e4] text-[var(--salec-color-soft-on-success)]",
    chipActive: "bg-[#0e8c7a] text-white border-[#0e8c7a]"
  },
  absent: {
    code: "0",
    short: "0",
    label: "Отсутствовал",
    color: "#94a3b8",
    dot: "bg-slate-400",
    cell: "bg-[#e2e8f0] text-slate-700",
    chipActive: "bg-[#0e8c7a] text-white border-[#0e8c7a]"
  },
  holiday: {
    code: "2",
    short: "В",
    label: "Выходной",
    color: "#3b82f6",
    dot: "bg-blue-500",
    cell: "bg-blue-500 text-white dark:bg-blue-500",
    chipActive: "bg-blue-500 text-white border-blue-500"
  },
  vacation: {
    code: "3",
    short: "О",
    label: "Отпуск",
    color: "#eab308",
    dot: "bg-yellow-400",
    cell: "bg-yellow-400 text-yellow-950 dark:bg-yellow-400 dark:text-yellow-950",
    chipActive: "bg-yellow-400 text-yellow-950 border-yellow-400"
  },
  sick: {
    code: "4",
    short: "Б",
    label: "Больничный",
    color: "#f97316",
    dot: "bg-orange-500",
    cell: "bg-orange-500 text-white dark:bg-orange-500",
    chipActive: "bg-orange-500 text-white border-orange-500"
  },
  trip: {
    code: "5",
    short: "К",
    label: "Командировка",
    color: "#a855f7",
    dot: "bg-purple-500",
    cell: "bg-purple-500 text-white dark:bg-purple-500",
    chipActive: "bg-purple-500 text-white border-purple-500"
  },
  late: { code: "6", short: "ОП", label: "Опоздал", color: "#d97706", dot: "bg-amber-600", cell: "bg-amber-500 text-white", chipActive: "bg-amber-600 text-white border-amber-600" },
  early_leave: { code: "7", short: "РУ", label: "Ранний уход", color: "#ea580c", dot: "bg-orange-600", cell: "bg-orange-400 text-white", chipActive: "bg-orange-600 text-white border-orange-600" },
  excused_absent: { code: "8", short: "УП", label: "Уважительная причина", color: "#64748b", dot: "bg-slate-500", cell: "bg-slate-300 text-slate-800", chipActive: "bg-slate-600 text-white border-slate-600" },
  unpaid_leave: { code: "9", short: "БС", label: "Без содержания", color: "#ca8a04", dot: "bg-yellow-600", cell: "bg-yellow-500 text-white", chipActive: "bg-yellow-600 text-white border-yellow-600" },
  overtime: { code: "10", short: "СВ", label: "Сверхурочно", color: "#059669", dot: "bg-[var(--salec-color-action-primary)]", cell: "bg-[var(--salec-color-action-primary)] text-white", chipActive: "bg-[var(--salec-color-action-primary)] text-white border-[var(--salec-color-action-primary)]" },
  weekend_work: { code: "11", short: "РВ", label: "Работа в выходной", color: "#0284c7", dot: "bg-sky-600", cell: "bg-sky-600 text-white", chipActive: "bg-sky-600 text-white border-sky-600" },
  remote: { code: "12", short: "УД", label: "Удалённо", color: "#4f46e5", dot: "bg-indigo-600", cell: "bg-indigo-600 text-white", chipActive: "bg-indigo-600 text-white border-indigo-600" },
  not_started: { code: "13", short: "—", label: "Не начался", color: "#cbd5e1", dot: "bg-slate-300", cell: "bg-[#f1f5f9] text-slate-600 ring-1 ring-inset ring-slate-300", chipActive: "bg-slate-400 text-white border-slate-400" }
};

export function statusMeta(s: AttendanceStatus): StatusMeta {
  return STATUS_META[s] ?? STATUS_META.worked;
}

export const SOURCE_META: Record<Source, { label: string; icon: LucideIcon }> = {
  manual: { label: "Ручной ввод", icon: PenLine },
  gps: { label: "GPS-визит", icon: MapPin },
  mobile_login: { label: "Вход в приложение", icon: Smartphone },
  auto: { label: "Автоматически", icon: Bot },
  mobile_photo: { label: "Фото-отметка (Face ID)", icon: Camera },
  mobile_video: { label: "Видео-отметка (3-код)", icon: Video },
  kiosk: { label: "Киоск бригады", icon: ShieldCheck },
  terminal: { label: "Терминал Face ID", icon: Clock },
  request: { label: "По заявке", icon: FileCheck2 }
};

export const MONTH_NAMES_RU = [
  "Январь",
  "Февраль",
  "Март",
  "Апрель",
  "Май",
  "Июнь",
  "Июль",
  "Август",
  "Сентябрь",
  "Октябрь",
  "Ноябрь",
  "Декабрь"
];

/** Короткие названия дней недели (Вс..Сб), индекс = getUTCDay(). */
export const WEEKDAY_SHORT_RU = ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"];

export function monthNow(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function parseMonth(month: string): { year: number; month: number } {
  const [y, m] = month.split("-").map((x) => Number.parseInt(x, 10));
  return { year: y, month: m };
}

export function shiftMonth(month: string, delta: number): string {
  const { year, month: m } = parseMonth(month);
  const d = new Date(Date.UTC(year, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function fmtMonthLabel(month: string): string {
  const { year, month: m } = parseMonth(month);
  return `${MONTH_NAMES_RU[m - 1] ?? m} ${year}`;
}

/** День недели (0=Вс..6=Сб) для даты YYYY-MM-DD в UTC. */
export function weekdayOf(dateIso: string): number {
  return new Date(`${dateIso}T00:00:00.000Z`).getUTCDay();
}

export function isSunday(dateIso: string): boolean {
  return weekdayOf(dateIso) === 0;
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Опорный день для статистики (как в прототипе — «на день», а не сумма за месяц):
 * текущий месяц → сегодня; иначе последний день месяца.
 */
export function referenceDate(month: string, days: number[]): string {
  const today = todayIso();
  if (today.startsWith(month)) return today;
  const last = days.length ? days[days.length - 1] : 1;
  return `${month}-${String(last).padStart(2, "0")}`;
}

/** Дата YYYY-MM-DD → DD.MM.YYYY. */
export function fmtRuDate(dateIso: string): string {
  const [y, m, d] = dateIso.split("-");
  return `${d}.${m}.${y}`;
}

export function initialsOf(fio: string): string {
  return fio
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .slice(0, 2)
    .join("");
}

/** User.role → qisqa yorliq (filtr chip / select). */
export const TIMESHEET_ROLE_LABELS: Record<string, string> = {
  admin: "Админ",
  agent: "Агент",
  supervisor: "Супервайзер",
  collector: "Инкассатор",
  expeditor: "Экспедитор",
  skladchik: "Складчик",
  auditor: "Аудитор",
  operator: "Оператор",
  director: "Директор",
  sales_director: "Директор по продажам",
  manager: "Менеджер",
  regional_manager: "Региональный менеджер",
  accountant: "Бухгалтер",
  warehouse_manager: "Менеджер склада",
  hr: "HR (кадры)",
  cashier: "Кассир"
};

export function timesheetRoleLabel(role: string | null | undefined): string {
  const raw = role == null ? "" : String(role);
  const key = raw.trim().toLowerCase();
  if (!key) return "—";
  return TIMESHEET_ROLE_LABELS[key] ?? raw;
}

/** Экспорт матрицы табеля в CSV (разделитель «;», BOM для Excel). mode: коды 0–5 или текст. */
export function exportTimesheetCsv(month: string, days: number[], rows: TimesheetRow[], mode: "codes" | "labels" = "codes") {
  const dayCols = days.map((d) => String(d).padStart(2, "0"));
  const head = ["ФИО", "Роль", "Smart-код", "Направление", "Филиал", "Итого", ...dayCols];
  const lines = rows.map((r) => {
    const total = r.cells.reduce((acc, c) => acc + statusWorkValue(c.status), 0);
    return [
      r.fio,
      timesheetRoleLabel(r.role),
      r.code ?? "",
      r.direction ?? "",
      r.branch ?? "",
      fmtTotal(total),
      ...r.cells.map((c) => (mode === "codes" ? STATUS_META[c.status].short : STATUS_META[c.status].label))
    ];
  });
  const csv = [head, ...lines].map((x) => x.map((y) => `"${String(y).replaceAll('"', '""')}"`).join(";")).join("\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `timesheet-${month}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
