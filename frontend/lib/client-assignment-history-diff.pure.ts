import type { HistorySlot } from "@/lib/client-assignment-history-api";

export type AssignmentChangeLine = { slot: number; field: string; from: string; to: string };

const DAY_LABELS: Record<number, string> = {
  1: "Пн",
  2: "Вт",
  3: "Ср",
  4: "Чт",
  5: "Пт",
  6: "Сб",
  7: "Вс"
};
const EMPTY = "—";
const UNKNOWN = "неизвестно";

function person(id: number | null | undefined, names: Record<string, string>): string {
  if (id == null) return EMPTY;
  return names[String(id)]?.trim() || `#${id}`;
}

function days(list: number[] | undefined): string {
  if (!list?.length) return EMPTY;
  return list.map((d) => DAY_LABELS[d] ?? String(d)).join(", ");
}

/** «было → стало» qatorlari: faqat o'zgargan maydonlar; before yo'q bo'lsa — «неизвестно». */
export function describeAssignmentChange(
  before: HistorySlot[] | null,
  after: HistorySlot[],
  names: Record<string, string>
): AssignmentChangeLine[] {
  const b = new Map((before ?? []).map((x) => [x.slot, x]));
  const a = new Map(after.map((x) => [x.slot, x]));
  const slots = [...new Set([...b.keys(), ...a.keys()])].sort((x, y) => x - y);
  const out: AssignmentChangeLine[] = [];
  for (const slot of slots) {
    const prev = b.get(slot);
    const next = a.get(slot);
    const fields: Array<[string, string, string]> = [
      ["Агент", person(prev?.agent_id, names), person(next?.agent_id, names)],
      [
        "Экспедитор",
        person(prev?.expeditor_user_id, names),
        person(next?.expeditor_user_id, names)
      ],
      ["Дни визита", days(prev?.visit_weekdays), days(next?.visit_weekdays)]
    ];
    for (const [field, from, to] of fields) {
      if (before == null) {
        if (to !== EMPTY) out.push({ slot, field, from: UNKNOWN, to });
      } else if (from !== to) {
        out.push({ slot, field, from, to });
      }
    }
  }
  return out;
}
