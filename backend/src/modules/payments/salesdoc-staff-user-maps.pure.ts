/** SalesDoc d0_* → локальный user id (агент и экспедитор раздельно, по филиалу). */

export function extractSalesDocPersonId(code: string | null | undefined): string | null {
  const m = /([a-z]\d+_\d+)/i.exec((code ?? "").trim());
  return m ? m[1].toLowerCase() : null;
}

/** `SD-And-ag-d0_8` → `and`; filial nomi `Namangan` → `nam`. */
export function salesDocBranchKey(value: string | null | undefined): string {
  const raw = (value ?? "").trim().toLowerCase().replace(/[''`ʻʼ‘’]/g, "");
  const fromCode = /^sd-([a-z]{3})-/.exec(raw);
  if (fromCode) return fromCode[1];
  if (raw.length >= 3) return raw.slice(0, 3);
  return raw;
}

export function buildSalesDocAgentExpeditorMaps(
  users: Array<{
    id: number;
    code: string | null;
    role: string | null;
    branch?: string | null;
    name?: string | null;
  }>,
  branchHint: string
): { agentBySdId: Map<string, number>; expeditorBySdId: Map<string, number> } {
  const want = salesDocBranchKey(branchHint);
  const agentBySdId = new Map<string, number>();
  const expeditorBySdId = new Map<string, number>();
  const agentUsers: Array<{ id: number; name: string; sd: string }> = [];
  const expUsers: Array<{ id: number; name: string; sd: string }> = [];
  for (const u of users) {
    const codeKey = salesDocBranchKey(u.code);
    const branchKey = salesDocBranchKey(u.branch);
    if (want && codeKey !== want && branchKey !== want) continue;
    const sd = extractSalesDocPersonId(u.code);
    if (!sd) continue;
    const code = (u.code ?? "").toLowerCase();
    const role = (u.role ?? "").toLowerCase();
    const name = (u.name ?? "").trim() || sd;
    if (role === "expeditor" || code.includes("-ex-")) {
      expUsers.push({ id: u.id, name, sd });
      continue;
    }
    if (role === "agent" || code.includes("-ag-")) {
      agentUsers.push({ id: u.id, name, sd });
    }
  }
  const apply = (
    list: Array<{ id: number; name: string; sd: string }>,
    target: Map<string, number>
  ) => {
    const merges = planSalesDocStaffMerges(list.map((u) => ({ id: u.id, name: u.name })));
    const alias = new Map<number, number>();
    for (const m of merges) for (const d of m.dropIds) alias.set(d, m.keepId);
    for (const u of list) {
      const id = alias.get(u.id) ?? u.id;
      if (!target.has(u.sd)) target.set(u.sd, id);
    }
  };
  apply(agentUsers, agentBySdId);
  apply(expUsers, expeditorBySdId);
  return { agentBySdId, expeditorBySdId };
}

/** Qatorlar ichidan eng ko‘p uchragan agent/exp SD id. */
export function majoritySalesDocStaffIds(
  lines: Array<{ agentId?: string; expId?: string }>
): { agentSdId: string; expSdId: string } {
  const agents = new Map<string, number>();
  const exps = new Map<string, number>();
  for (const line of lines) {
    const a = (line.agentId ?? "").trim().toLowerCase();
    const e = (line.expId ?? "").trim().toLowerCase();
    if (a) agents.set(a, (agents.get(a) ?? 0) + 1);
    if (e) exps.set(e, (exps.get(e) ?? 0) + 1);
  }
  const top = (m: Map<string, number>) =>
    [...m.entries()].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]))[0]?.[0] ?? "";
  return { agentSdId: top(agents), expSdId: top(exps) };
}

export type SalesDocAgentSpan = { agentId: number; first: string; last: string };

/** Zakaz sanasi bo‘yicha agent oraliklari (bir xil agent biriktiriladi). */
export function buildSalesDocAgentSpans(
  rows: Array<{ agentId: number | null; day: string }>
): SalesDocAgentSpan[] {
  const by = new Map<number, SalesDocAgentSpan>();
  for (const row of rows) {
    if (!row.agentId || !/^\d{4}-\d{2}-\d{2}/.test(row.day)) continue;
    const day = row.day.slice(0, 10);
    const cur = by.get(row.agentId);
    if (!cur) {
      by.set(row.agentId, { agentId: row.agentId, first: day, last: day });
      continue;
    }
    if (day < cur.first) cur.first = day;
    if (day > cur.last) cur.last = day;
  }
  return [...by.values()].sort((a, b) => a.first.localeCompare(b.first) || a.last.localeCompare(b.last));
}

/** Oraliklar kesishmasa — ketma-ket; bitta ish joyi (oxirgi agent). */
export function isSequentialAgentSpans(spans: SalesDocAgentSpan[]): boolean {
  if (spans.length <= 1) return true;
  const sorted = [...spans].sort((a, b) => a.first.localeCompare(b.first) || a.last.localeCompare(b.last));
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i]!.first <= sorted[i - 1]!.last) return false;
  }
  return true;
}

export function pickWorkplaceAgentId(spans: SalesDocAgentSpan[]): number | null {
  if (!spans.length) return null;
  const sorted = [...spans].sort((a, b) => b.last.localeCompare(a.last) || b.first.localeCompare(a.first));
  return sorted[0]?.agentId ?? null;
}

/** Katta/kichik, x/h, qo‘sh bo‘shliq — bir xil odam uchun. */
export function normalizeSalesDocPersonName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[''`ʻʼ‘’]/g, "")
    .replace(/ё/g, "e")
    .replace(/kh/g, "h")
    .replace(/x/g, "h")
    .replace(/[^a-zа-яё0-9\s]/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let left = i - 1;
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const diag = left;
      left = prev[j]!;
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      prev[j] = Math.min(prev[j]! + 1, prev[j - 1]! + 1, diag + cost);
    }
  }
  return prev[b.length]!;
}

/** «Rahmanov Rasul» ≈ «RAXMONOV RASUL» (bir xil ism, kichik yozuv farqi). */
export function areSameSalesDocPersonName(a: string, b: string): boolean {
  const na = normalizeSalesDocPersonName(a);
  const nb = normalizeSalesDocPersonName(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  const ta = na.split(" ").filter(Boolean);
  const tb = nb.split(" ").filter(Boolean);
  if (ta.length < 2 || tb.length < 2 || ta.length !== tb.length) return false;
  // Familiya ±1 belgi, qolgan tokenlar teng
  if (levenshtein(ta[0]!, tb[0]!) > 1) return false;
  for (let i = 1; i < ta.length; i++) {
    if (ta[i] !== tb[i]) return false;
  }
  return true;
}

export type SalesDocStaffDup = { keepId: number; dropIds: number[] };

/** Filial ichida bir xil ismli agent/exp ni birlashtirish juftlari. */
export function planSalesDocStaffMerges(
  users: Array<{ id: number; name: string; score?: number }>
): SalesDocStaffDup[] {
  const alive = [...users].sort((a, b) => (b.score ?? 0) - (a.score ?? 0) || a.id - b.id);
  const used = new Set<number>();
  const out: SalesDocStaffDup[] = [];
  for (let i = 0; i < alive.length; i++) {
    const keep = alive[i]!;
    if (used.has(keep.id)) continue;
    const dropIds: number[] = [];
    for (let j = i + 1; j < alive.length; j++) {
      const other = alive[j]!;
      if (used.has(other.id)) continue;
      if (!areSameSalesDocPersonName(keep.name, other.name)) continue;
      dropIds.push(other.id);
      used.add(other.id);
    }
    if (!dropIds.length) continue;
    used.add(keep.id);
    out.push({ keepId: keep.id, dropIds });
  }
  return out;
}
