import { describe, expect, it } from "vitest";
import { computePayroll, type CalcItem } from "../src/modules/payroll/payroll.calc.pure";
import { ZERO_METRICS } from "../src/modules/payroll/payroll-kpi-fact.pure";
import {
  buildFormulaVars,
  type PayrollCalcInputs
} from "../src/modules/payroll/payroll.formula-vars";
import { normalizeVarName } from "../src/modules/payroll/payroll.formula-engine";
import { paymentIdsFromRequest } from "../src/modules/payroll/payroll-payment.pure";
import {
  parseSchemeRule,
  type EmployeeAttrs,
  type SchemeRule
} from "../src/modules/payroll/payroll.scheme.types";

const inputs = (o: Partial<PayrollCalcInputs> = {}): PayrollCalcInputs => ({
  base_full: 0,
  base_salary: 0,
  plan_days: 26,
  worked_days: 26,
  vacation_days: 0,
  sick_days: 0,
  trip_days: 0,
  absent_days: 0,
  half_days: 0,
  late_unexcused_days: 0,
  late_minutes: 0,
  early_leave_minutes: 0,
  overtime_hours: 0,
  fact_total: { ...ZERO_METRICS, cost: 50_000_000 },
  fact_by_group: new Map(),
  returned_sum: 0,
  plan_total: { ...ZERO_METRICS, cost: 100_000_000 },
  plan_by_group: new Map(),
  expeditor: { delivered_count: 0, delivered_sum: 0, delivered_volume: 0, clients: 0 },
  team_total: null,
  team_by_group: null,
  advances_paid: 0,
  payment_plan: 200_000_000,
  payment_fact: 170_000_000,
  ...o
});

const items = new Map<number, CalcItem>([
  [11, { id: 11, name: "KPI оплата", type: "allowance", system_key: null }],
  [12, { id: 12, name: "Бонус", type: "allowance", system_key: null }],
  [900, { id: 900, name: "Аванс", type: "deduction", system_key: "advance" }],
  [910, { id: 910, name: "Корректировка", type: "allowance", system_key: "correction" }],
  [920, { id: 920, name: "Qarzdorlik", type: "deduction", system_key: "carry" }]
]);
const systemIds = { advance: 900, correction: 910, carry: 920 };
const attrs: EmployeeAttrs = {
  branch: "AND",
  trade_direction_id: 1,
  position: null,
  tenure_months: 12
};

const rule = (row: {
  code: string;
  name: string;
  kind: string;
  item_id: number | null;
  params: unknown;
}): SchemeRule => {
  const r = parseSchemeRule(row);
  if ("error" in r) throw new Error(r.error);
  return r;
};

const paymentKpi = rule({
  code: "kpi_pay",
  name: "KPI оплата",
  kind: "kpi",
  item_id: 11,
  params: {
    fund: 3_000_000,
    parts: [{ metric: "payment", mode: "total", weight: 100 }],
    scale: [
      { at: 60, pay: 60 },
      { at: 150, pay: 150 }
    ]
  }
});

const run = (rules: SchemeRule[], o: Partial<PayrollCalcInputs> = {}) =>
  computePayroll({
    inputs: inputs(o),
    items,
    salaryFormula: null,
    formulas: [],
    kept: [],
    systemIds,
    carryAmount: 0,
    salaryPaid: 0,
    scheme: { scheme_id: 1, rules, attrs, overrides: new Map(), groupNames: new Map() }
  });

const lineOf = (r: ReturnType<typeof run>, itemId: number) =>
  r.lines.find((l) => l.item_id === itemId);

describe("KPI по оплате (60–150% по факту)", () => {
  it("170 из 200 млн = 85% → 85% фонда", () => {
    const line = lineOf(run([paymentKpi]), 11);
    expect(line?.amount).toBe(2_550_000);
    expect(line?.explain?.parts?.[0]).toMatchObject({
      plan: 200_000_000,
      fact: 170_000_000,
      pct: 85,
      pay_pct: 85
    });
  });

  it("ниже 60% — ноль", () => {
    expect(lineOf(run([paymentKpi], { payment_fact: 110_000_000 }), 11)?.amount ?? 0).toBe(0);
  });

  it("ровно 60% — 60% фонда", () => {
    expect(lineOf(run([paymentKpi], { payment_fact: 120_000_000 }), 11)?.amount).toBe(1_800_000);
  });

  it("выше 150% — потолок 150%", () => {
    expect(lineOf(run([paymentKpi], { payment_fact: 400_000_000 }), 11)?.amount).toBe(4_500_000);
  });

  it("без плана оплаты — ноль и предупреждение", () => {
    const r = run([paymentKpi], { payment_plan: 0 });
    expect(lineOf(r, 11)?.amount ?? 0).toBe(0);
    expect(r.warnings).toContain("kpi_pay:no_plan");
  });

  it("план продаж не влияет на KPI оплаты", () => {
    const r = run([paymentKpi], { plan_total: { ...ZERO_METRICS, cost: 0 } });
    expect(lineOf(r, 11)?.amount).toBe(2_550_000);
  });
});

describe("KPI «Оплата от продаж» (план = факт продаж месяца)", () => {
  const vsSales = rule({
    code: "kpi_col",
    name: "KPI оплата",
    kind: "kpi",
    item_id: 11,
    params: {
      fund: 3_000_000,
      parts: [{ metric: "payment_vs_sales", mode: "total", weight: 100 }],
      scale: [
        { at: 60, pay: 60 },
        { at: 150, pay: 150 }
      ]
    }
  });

  it("продал 100 млн, собрал 85 млн → 85% фонда; план оплаты не нужен", () => {
    const r = run([vsSales], {
      fact_total: { ...ZERO_METRICS, cost: 100_000_000 },
      payment_fact: 85_000_000,
      payment_plan: 0
    });
    const line = lineOf(r, 11);
    expect(line?.amount).toBe(2_550_000);
    expect(line?.explain?.parts?.[0]).toMatchObject({
      plan: 100_000_000,
      fact: 85_000_000,
      pct: 85
    });
  });

  it("собрал меньше 60% от продаж — ноль", () => {
    expect(
      lineOf(
        run([vsSales], {
          fact_total: { ...ZERO_METRICS, cost: 100_000_000 },
          payment_fact: 50_000_000
        }),
        11
      )?.amount ?? 0
    ).toBe(0);
  });

  it("собрал старые долги больше 150% — потолок", () => {
    expect(
      lineOf(
        run([vsSales], {
          fact_total: { ...ZERO_METRICS, cost: 100_000_000 },
          payment_fact: 200_000_000
        }),
        11
      )?.amount
    ).toBe(4_500_000);
  });

  it("нет продаж — ноль и предупреждение", () => {
    const r = run([vsSales], { fact_total: { ...ZERO_METRICS, cost: 0 } });
    expect(lineOf(r, 11)?.amount ?? 0).toBe(0);
    expect(r.warnings).toContain("kpi_col:no_plan");
  });

  it("переменная и условие «Оплата от продаж (%)»", () => {
    const i = inputs({
      fact_total: { ...ZERO_METRICS, cost: 100_000_000 },
      payment_fact: 85_000_000
    });
    const vars = buildFormulaVars(i, null, new Map(), { allowances: 0, deductions: 0 });
    expect(vars.get(normalizeVarName("Оплата от продаж (%)"))).toBe(85);
    const fixed = rule({
      code: "fix2",
      name: "Бонус",
      kind: "fixed",
      item_id: 12,
      params: { amount: 100_000, when: [{ field: "payment_sales_pct", op: ">=", value: 80 }] }
    });
    expect(
      lineOf(
        run([fixed], {
          fact_total: { ...ZERO_METRICS, cost: 100_000_000 },
          payment_fact: 85_000_000
        }),
        12
      )?.amount
    ).toBe(100_000);
  });
});

describe("условие и ставка по оплате", () => {
  it("условие «Выполнение оплаты ≥ 80%»", () => {
    const fixed = rule({
      code: "fix1",
      name: "Бонус",
      kind: "fixed",
      item_id: 12,
      params: { amount: 500_000, when: [{ field: "payment_pct", op: ">=", value: 80 }] }
    });
    expect(lineOf(run([fixed]), 12)?.amount).toBe(500_000);
    expect(lineOf(run([fixed], { payment_fact: 150_000_000 }), 12)?.amount ?? 0).toBe(0);
  });

  it("ставка 1% от суммы оплат", () => {
    const rate = rule({
      code: "rate1",
      name: "Бонус",
      kind: "rate",
      item_id: 12,
      params: { metric: "payment_sum", rate: 1, percent: true }
    });
    expect(lineOf(run([rate]), 12)?.amount).toBe(1_700_000);
  });
});

describe("переменные формулы по оплате", () => {
  it("План, Факт и Выполнение", () => {
    const vars = buildFormulaVars(inputs(), null, new Map(), { allowances: 0, deductions: 0 });
    expect(vars.get(normalizeVarName("Оплата (План)"))).toBe(200_000_000);
    expect(vars.get(normalizeVarName("Оплата (Факт)"))).toBe(170_000_000);
    expect(vars.get(normalizeVarName("Оплата - Выполнение (%)"))).toBe(85);
  });

  it("без данных — нули", () => {
    const vars = buildFormulaVars(
      inputs({ payment_plan: undefined, payment_fact: undefined }),
      null,
      new Map(),
      { allowances: 0, deductions: 0 }
    );
    expect(vars.get(normalizeVarName("Оплата (Факт)"))).toBe(0);
    expect(vars.get(normalizeVarName("Оплата - Выполнение (%)"))).toBe(0);
  });
});

describe("paymentIdsFromRequest", () => {
  it("id из пути", () => {
    expect(paymentIdsFromRequest("/api/aksit/payments/12/confirm", null)).toEqual([12]);
    expect(paymentIdsFromRequest("/api/aksit/payments/7", null)).toEqual([7]);
  });

  it("ids из тела пакетных запросов", () => {
    expect(
      paymentIdsFromRequest("/api/aksit/payments/batch-confirm", { ids: [3, 4, 3, "x", -1] })
    ).toEqual([3, 4]);
  });

  it("чужие пути и создание без id — пусто", () => {
    expect(paymentIdsFromRequest("/api/aksit/orders/5", null)).toEqual([]);
    expect(paymentIdsFromRequest("/api/aksit/payments", { client_id: 5 })).toEqual([]);
  });
});
