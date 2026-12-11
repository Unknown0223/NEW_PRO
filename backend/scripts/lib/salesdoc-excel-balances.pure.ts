/**
 * SalesDoc «Балансы клиентов» Excel qatorlarini parse qilish (FARQ yoki Общий).
 */

export type SalesDocExcelBalanceRow = {
  code: string;
  name: string;
  arena: number;
  sd: number;
  farq: number;
  agentCode: string;
  agentName: string;
  expeditor: string;
  sourceCol: "DOKTOR" | "OBSHIY";
};

export function parseSalesDocExcelNumber(v: unknown): number {
  if (v == null || v === "") return 0;
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  let s = String(v).trim().replace(/\s/g, "");
  // 664,900 → thousands; 664,9 → decimal
  if (/^-?\d{1,3}(,\d{3})+$/.test(s)) s = s.replace(/,/g, "");
  else s = s.replace(",", ".");
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
}

export function pickSalesDocBalanceColumns(cols: string[]): {
  idCol: string;
  nameCol: string;
  sdCol: string;
  sourceCol: "DOKTOR" | "OBSHIY";
  arenaCol: string | null;
  farqCol: string | null;
  agentCodeCol: string | null;
  agentNameCol: string | null;
  expeditorCol: string | null;
} {
  const idCol =
    cols.find((c) => /ид/i.test(c) && /клиент/i.test(c)) ??
    cols.find((c) => /клиент/i.test(c) && /id/i.test(c)) ??
    cols.find((c) => c.toLowerCase().includes("id")) ??
    cols[0]!;
  const nameCol =
    cols.find((c) => /название/i.test(c)) ??
    cols.find((c) => c === "Клиент") ??
    cols[1] ??
    idCol;
  const doktorCol = cols.find((c) => /DOKTOR|ДОКТОР/i.test(c));
  const obshiyCol = cols.find((c) => c.trim() === "Общий" || /общий/i.test(c));
  const sdCol = doktorCol ?? obshiyCol;
  if (!sdCol) {
    throw new Error(`no SALES DOKTOR/Общий column in ${cols.join("|")}`);
  }
  return {
    idCol,
    nameCol,
    sdCol,
    sourceCol: doktorCol ? "DOKTOR" : "OBSHIY",
    arenaCol: cols.find((c) => /AREN/i.test(c)) ?? null,
    farqCol: cols.find((c) => /FARQ/i.test(c)) ?? null,
    agentCodeCol: cols.find((c) => /код\s*агент/i.test(c)) ?? null,
    agentNameCol: cols.find((c) => c.trim() === "Агент" || /^агент$/i.test(c.trim())) ?? null,
    expeditorCol: cols.find((c) => /экспедитор/i.test(c)) ?? null
  };
}

export function mapSalesDocExcelBalanceRows(
  rows: Array<Record<string, unknown>>,
  cols: string[]
): SalesDocExcelBalanceRow[] {
  if (!rows.length) return [];
  const picked = pickSalesDocBalanceColumns(cols);
  return rows
    .map((r) => {
      const code = String(r[picked.idCol] ?? "").trim();
      const sd = parseSalesDocExcelNumber(r[picked.sdCol]);
      const arena = picked.arenaCol
        ? parseSalesDocExcelNumber(r[picked.arenaCol])
        : 0;
      const farq = picked.farqCol
        ? parseSalesDocExcelNumber(r[picked.farqCol])
        : arena
          ? Math.round((arena - sd) * 100) / 100
          : 0;
      return {
        code,
        name: String(r[picked.nameCol] ?? "").trim(),
        arena,
        sd,
        farq,
        agentCode: picked.agentCodeCol
          ? String(r[picked.agentCodeCol] ?? "").trim()
          : "",
        agentName: picked.agentNameCol
          ? String(r[picked.agentNameCol] ?? "").trim()
          : "",
        expeditor: picked.expeditorCol
          ? String(r[picked.expeditorCol] ?? "").trim()
          : "",
        sourceCol: picked.sourceCol
      };
    })
    .filter((r) => r.code.length > 0);
}
