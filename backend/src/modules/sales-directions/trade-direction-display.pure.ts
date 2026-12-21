/** UI / API yorliq: inson o‘qiydigan **nom** (kod emas). */
export function tradeDirectionDisplayFromRef(
  ref: { code: string | null; name: string } | null | undefined,
  legacy: string | null
): string | null {
  if (ref) {
    const v = (ref.name?.trim() || ref.code?.trim() || "").trim();
    if (v) return v;
  }
  return legacy?.trim() || null;
}

/** Qoida qiymati nom yoki kod bo‘lsa, katalogdagi juftini ham qaytaradi. */
export function expandTradeDirectionMatchTokens(
  values: string[],
  catalog: Array<{ name: string; code: string | null }>
): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const add = (raw: string | null | undefined) => {
    const t = (raw ?? "").trim();
    if (!t) return;
    const key = t.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push(t);
  };
  for (const value of values) {
    add(value);
    const needle = value.trim().toLowerCase();
    if (!needle) continue;
    for (const row of catalog) {
      const name = row.name.trim();
      const code = row.code?.trim() ?? "";
      if (name.toLowerCase() === needle || code.toLowerCase() === needle) {
        add(name);
        add(code);
      }
    }
  }
  return out;
}
