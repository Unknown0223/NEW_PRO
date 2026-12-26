/**
 * RES Excel (Andijon ustuni) → SA `kpi_groups.name` va mahsulot kodlari.
 * Manba: РЕС_2026_09 ЗП (3).xlsx · SAVDO_PLAN M:W
 */

export const RES_PRIMARY_KPI_GROUP_NAMES = [
  "POMPI LIPUCHKA",
  "ZERELLE",
  "BEBILIS & POMPI",
  "CHIKAKO"
] as const;

export type ResPrimaryKpiGroupName = (typeof RES_PRIMARY_KPI_GROUP_NAMES)[number];

const LABEL_TO_GROUP: Array<{ match: RegExp; group: ResPrimaryKpiGroupName }> = [
  { match: /помпи\s*лп|kpl-?\s*1|pompi\s*lp/i, group: "POMPI LIPUCHKA" },
  { match: /жс|kpl-?\s*2|zerelle/i, group: "ZERELLE" },
  { match: /бебелис|beb[ei]lis|kpi\s*3|помпи\s*тр/i, group: "BEBILIS & POMPI" },
  { match: /чикако|chikako/i, group: "CHIKAKO" }
];

/** Excel Andijon (yoki boshqa) KPI yorlig‘idan SA guruh nomi. */
export function resolveResKpiGroupName(label: string): ResPrimaryKpiGroupName | null {
  const t = label.trim();
  if (!t) return null;
  for (const row of LABEL_TO_GROUP) {
    if (row.match.test(t)) return row.group;
  }
  return null;
}

/** Exceldagi 1С kodlari — guruh bo‘yicha (Andijon). */
export function resExcelProductBindings(): Map<ResPrimaryKpiGroupName, string[]> {
  return new Map([
    [
      "POMPI LIPUCHKA",
      ["T-0170", "T-0171", "T-0172", "T-0173", "T-0174", "T-0175", "G-PM006", "G-PM004", "G-PM003", "G-PM002", "G-PM001", "G-PM005"]
    ],
    [
      "ZERELLE",
      ["EJ-001", "EJ-002", "VL-001", "VL-002", "VL-003", "VL-004", "JN-003", "JN-004", "EJ-003", "EJ-004", "JN-005", "JN-006"]
    ],
    [
      "BEBILIS & POMPI",
      ["G-BT001", "G-BT005", "G-BT004", "G-BT003", "G-BT002", "G-PT001", "G-PT004", "G-PT003", "G-PT002"]
    ],
    ["CHIKAKO", ["G-CK001", "G-CK002", "G-CK003", "G-CK004", "G-CK005", "G-CM001", "G-CM002", "G-CM003", "G-CM004", "G-CM005"]]
  ]);
}
