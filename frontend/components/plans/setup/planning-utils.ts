import type { PlanningEmployee } from "./planning-api";

/** Reja qiymati: minglik bo‘shliq, NBSP va vergulni hisobga oladi. */
export function parsePlanningNumber(value: number | string | null | undefined): number {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  let normalized = String(value ?? "").replace(/[\s\u00a0\u202f]/g, "");
  if (/^\d{1,3}(,\d{3})+$/.test(normalized)) normalized = normalized.replace(/,/g, "");
  else normalized = normalized.replace(/,/g, ".");
  if (normalized.trim() === "") return 0;
  const parsed = Number.parseFloat(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function formatNumber(value: number | string): string {
  const num = parsePlanningNumber(value);
  if (!Number.isFinite(num)) return "0";
  return new Intl.NumberFormat("ru-RU").format(num);
}

/** Smart-kod ustuni — faqat kod, nomga qo‘shilmaydi. */
export function planningCodeLabel(code: string | null | undefined): string {
  const trimmed = (code ?? "").trim();
  return trimmed.length > 0 ? trimmed : "—";
}

/** Filial / SVR / agent qatorlari — alohida fon. */
export function planningRowClass(role: string): string {
  if (role === "branch") return "bg-sky-50";
  if (role === "supervisor") return "bg-amber-50";
  if (role === "agent") return "bg-emerald-50/70";
  return "bg-white";
}

export function getRoleLabel(role: string): string {
  switch (role) {
    case "director":
      return "Директор";
    case "sales_director":
      return "Директор по продажам";
    case "commercial_director":
      return "Коммерческий директор";
    case "manager":
      return "Менеджер";
    case "regional_manager":
      return "Региональный менеджер";
    case "branch":
      return "Филиал";
    case "supervisor":
      return "Супервайзер";
    case "agent":
      return "Агент";
    case "admin":
      return "Администратор";
    case "operator":
      return "Оператор";
    default:
      return role;
  }
}

export const PLANNING_MONTHS = [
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
] as const;

export const ROLE_SORT_PRIORITY: Record<string, number> = {
  director: 0,
  sales_director: 1,
  commercial_director: 2,
  manager: 3,
  regional_manager: 3,
  admin: 3,
  operator: 3,
  branch: 3,
  supervisor: 4,
  agent: 5
};

export function sortEmployeesByRole(a: PlanningEmployee, b: PlanningEmployee): number {
  const pa = ROLE_SORT_PRIORITY[a.role] ?? 99;
  const pb = ROLE_SORT_PRIORITY[b.role] ?? 99;
  if (pa !== pb) return pa - pb;
  return a.name.localeCompare(b.name, "ru");
}

/** Reja kiritish — filial tuguni emas, qolgan daraxt xodimlari. */
export function canRoleSetPlan(role: string): boolean {
  const r = role.trim();
  if (r === "branch") return false;
  return (
    r === "supervisor" ||
    r === "manager" ||
    r === "director" ||
    r === "sales_director" ||
    r === "commercial_director" ||
    r === "admin" ||
    r === "operator" ||
    r === "regional_manager" ||
    r === "agent"
  );
}

/** Jadvaldagi rol ustuni — tizim roli + «Степень N» (agar zanjirda bo‘lsa). */
export function getPlanningRoleLabel(emp: PlanningEmployee): string {
  const base = getRoleLabel(emp.role);
  if (emp.chain_level != null && emp.chain_level > 0) {
    return `${base} · Степень ${emp.chain_level}`;
  }
  return base;
}

/** Reja kiritish: zanjir bosqichlari (Степень) ham SVR kabi; filial — faqat guruh. */
export function canEmployeeSetPlan(emp: PlanningEmployee): boolean {
  if (emp.role === "branch") return false;
  if (emp.chain_level != null && emp.chain_level > 0) return true;
  return canRoleSetPlan(emp.role);
}

/**
 * Agent × KPI: guruhda agent ro‘yxati bo‘lsa — faqat bog‘langanlarga input.
 * Ro‘yxat bo‘sh yoki agent emas — ochiq (SVR/rahbar rollup).
 */
export function isPlanningKpiCellEditable(
  emp: PlanningEmployee,
  kpiGroupId: number,
  agentKpiIds: Record<string, number[]> | undefined,
  kpiGroupIdsWithAgents: number[] | undefined
): boolean {
  if (emp.role !== "agent") return true;
  const restricted = kpiGroupIdsWithAgents ?? [];
  if (!restricted.includes(kpiGroupId)) return true;
  const ids = agentKpiIds?.[String(emp.id)] ?? [];
  return ids.includes(kpiGroupId);
}

/**
 * Filial / SVR ostidagi barcha agentlarning metrika yig‘indisi (rekursiv).
 * Ota qatorda o‘z targeti 0 bo‘lsa — shu rollup ko‘rsatiladi.
 */
export function sumDescendantAgentMetric(
  rootId: number,
  employees: PlanningEmployee[],
  getAgentValue: (agentId: number) => number
): number {
  const childrenOf = (parentId: number) =>
    employees.filter((e) => e.parent_id === parentId);
  let sum = 0;
  const walk = (id: number) => {
    for (const child of childrenOf(id)) {
      if (child.role === "agent") {
        sum += getAgentValue(child.id);
      } else {
        walk(child.id);
      }
    }
  };
  walk(rootId);
  return sum;
}

/** Qidiruv: mos kelgan xodim + uning barcha ota-zanjirlari saqlanadi (daraxt buzilmasin). */
export function filterEmployeesWithAncestors(
  employees: PlanningEmployee[],
  query: string
): PlanningEmployee[] {
  const q = query.trim().toLowerCase();
  if (!q) return employees;

  const byId = new Map(employees.map((e) => [e.id, e]));
  const keep = new Set<number>();

  for (const e of employees) {
    if (!e.name.toLowerCase().includes(q)) continue;
    keep.add(e.id);
    let pid = e.parent_id;
    while (pid != null) {
      keep.add(pid);
      pid = byId.get(pid)?.parent_id ?? null;
    }
  }

  return employees.filter((e) => keep.has(e.id));
}

/** Metrika nomi uchun minimal ustun kengligi (px). */
export const METRIC_LABEL_MIN_WIDTH: Record<string, number> = {
  Сумма: 76,
  Количество: 92,
  Объем: 76,
  АКБ: 68,
  "Кол-во-заказов": 108
};

const METRIC_FIELD_BY_LABEL: Record<string, string> = {
  Сумма: "cost",
  Количество: "count",
  Объем: "volume",
  АКБ: "acb",
  "Кол-во-заказов": "order_count"
};

/** Matn uzunligidan taxminiy kenglik (11px shrift). */
export function estimateTextWidthPx(text: string, pxPerChar = 6.8): number {
  return Math.ceil(text.length * pxPerChar);
}

/** KPI ustuni: sarlavha va katak qiymatlaridan kenglik hisoblash. */
export function computeMetricColumnWidths(input: {
  groups: Array<{ id: number; metrics: string[] }>;
  employees: PlanningEmployee[];
  kpiTargets: Array<{
    id: number;
    plan_id: number;
    user_id: number;
    cost: string;
    count: string;
    volume: string;
    acb: string;
    order_count: number;
  }>;
  plans: Array<{ id: number; kpi_group_id: number }>;
  localValues: Record<string, string>;
}): Record<string, number> {
  const { groups, employees, kpiTargets, plans, localValues } = input;
  const widths: Record<string, number> = {};
  const planByGroup = new Map(plans.map((p) => [p.kpi_group_id, p.id]));

  for (const group of groups) {
    const planId = planByGroup.get(group.id);
    for (const metric of group.metrics) {
      const field = METRIC_FIELD_BY_LABEL[metric] as keyof (typeof kpiTargets)[0] | undefined;
      const colKey = `${group.id}:${metric}`;
      let w = METRIC_LABEL_MIN_WIDTH[metric] ?? estimateTextWidthPx(metric) + 16;

      if (planId != null && field) {
        for (const emp of employees) {
          const target = kpiTargets.find((t) => t.plan_id === planId && t.user_id === emp.id);
          if (!target) continue;
          const override = localValues[`${target.id}:${field}`];
          const raw =
            override !== undefined
              ? override
              : typeof target[field] === "number"
                ? String(target[field])
                : String(target[field] ?? "0");
          const num = parsePlanningNumber(raw);
          if (Number.isFinite(num) && num !== 0) {
            const display = formatNumber(num);
            w = Math.max(w, estimateTextWidthPx(display) + 30);
          }
        }
      }

      widths[colKey] = Math.max(w, 72);
    }
  }

  return widths;
}

/** @deprecated — computeMetricColumnWidths ishlatiladi */
export const METRIC_COL_WIDTH = 76;
