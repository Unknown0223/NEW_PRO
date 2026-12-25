import type { OutcomeMethodId, ProposalIssue } from "@salec/plans-proposal";

const FORMULA_ERRORS: Record<string, string> = {
  "Noma’lum asos": "Неизвестная база",
  "Noma’lum usul": "Неизвестный способ",
  "Qiymat son bo‘lishi kerak": "Значение должно быть числом",
  "Foiz −100% dan +1000% gacha": "Процент от −100% до +1000%",
  "Foizda ko‘pi bilan 2 kasr xonasi": "В проценте не больше 2 знаков после запятой",
  "Summa juda katta": "Сумма слишком большая",
  "Summada ko‘pi bilan 2 kasr xonasi": "В сумме не больше 2 знаков после запятой"
};

const ISSUE_BY_CODE: Record<string, string> = {
  NO_PREVIOUS_PLAN: "В выбранном месяце старый план не найден. Введите план вручную.",
  PLAN_NOT_APPROVED: "Старый план ещё не утверждён. Проверьте фильтр статуса или исходный месяц.",
  SOURCE_NOT_CLOSED:
    "Выбран старый план, но исходный месяц ещё не закрыт. Пересчитайте перед итоговым планом.",
  SOURCE_UPDATED: "Старый план обновлён после снимка факта. Рекомендуется пересчитать.",
  ZERO_BASE: "База равна 0. Проверьте нового сотрудника или задержку данных.",
  NO_FACT: "В исходном месяце нет данных факта. Ноль не подставлялся.",
  NEGATIVE_NET: "Возвраты больше продаж; для расчёта чистый факт принят равным 0.",
  PARTIAL_PERIOD: "Исходный месяц неполный: значение MTD — не полный месячный факт.",
  INACTIVE: "Сотрудник неактивен.",
  NOT_LINKED: "Сотрудник не привязан к выбранной группе KPI.",
  OUTLIER:
    "База в 2 раза больше медианы последних месяцев. Проверьте разовую крупную продажу."
};

export function formulaErrorRu(message: string | null): string | null {
  if (!message) return null;
  return FORMULA_ERRORS[message] ?? message;
}

export function ruleNameRu(name: string): string {
  if (name === "Jadval formula") return "Формула таблицы";
  if (name === "Umumiy qoida") return "Общее правило";
  if (name === "Hisobdan chiqarilgan") return "Исключено из расчёта";
  if (name === "Qo‘lda kiritilgan") return "Введено вручную";
  return name;
}

export function issueMessageRu(issue: ProposalIssue): string {
  const suffix = issue.message.includes("Qo‘lda kiritilgan qiymat manba o‘rnini bosadi.")
    ? " Ручное значение заменяет источник."
    : "";
  if (issue.code === "ZERO_BASE" && issue.message.includes("Eski reja")) {
    return `Старый план 0 сум. Процентный рост даёт 0.${suffix}`;
  }
  if (issue.code === "PROJECTED") {
    const match = issue.message.match(/×\s*(\d+)\s*\/\s*(\d+)/);
    return match
      ? `Прогноз по рабочим дням: × ${match[1]} / ${match[2]}. Это оценка, не факт.`
      : "Прогноз по рабочим дням. Это оценка, не факт.";
  }
  if (issue.code === "MANUAL_REQUIRED" && issue.message.startsWith("Qo‘lda:")) {
    return `Вручную: ${issue.message.slice("Qo‘lda:".length).trim()}`;
  }
  if (issue.code === "MANUAL_REQUIRED") {
    return "Рассчитанный план равен 0. Введите положительный план или проверьте источник.";
  }
  if (issue.code === "ROUNDED") {
    const match = issue.message.match(/(\d+)/);
    return match
      ? `Итоговое значение округлено с шагом ${match[1]} тийин.`
      : "Итоговое значение округлено.";
  }
  if (issue.code === "BIG_INCREASE") {
    const match = issue.message.match(/\+([\d\s.,]+)%/);
    return match
      ? `Относительно базы +${match[1].trim()}% — выше порога.`
      : "Рост относительно базы выше порога.";
  }
  const mapped = ISSUE_BY_CODE[issue.code];
  return mapped ? `${mapped}${suffix}` : issue.message;
}

export const OUTCOME_METHOD_RU: Record<
  OutcomeMethodId,
  { name: string; description: string }
> = {
  fact_10: {
    name: "Чистый факт +10%",
    description: "Стандартное предложение: чистый факт прошлого месяца +10%"
  },
  fact_5: {
    name: "Чистый факт +5%",
    description: "Осторожное предложение: чистый факт прошлого месяца +5%"
  },
  previous_plan: {
    name: "Старый план (без изменений)",
    description: "Копируется утверждённый план прошлого месяца"
  },
  history_median: {
    name: "Медиана 3 месяцев",
    description: "Медиана чистого факта предыдущих 3 закрытых месяцев"
  },
  draft: {
    name: "Текущий общий черновик",
    description: "Текущие правила черновика заново применяются к тому периоду"
  }
};
