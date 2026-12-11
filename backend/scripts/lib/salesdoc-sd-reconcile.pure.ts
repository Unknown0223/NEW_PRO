/**
 * SalesDoc ↔ SA filial reconcile: conflicting aligns, orphan orders, client expeditors.
 */

export function excelAlignNumberPrefix(branch: "namangan" | "qoqon"): string {
  return `sd-${branch}-excel-align`;
}

export function sdAlignNumberPrefix(branch: "namangan" | "qoqon"): string {
  return `sd-${branch}-align`;
}

/** Excel align to‘lovlari SD align bilan urushadi — soft-delete ro‘yxati. */
export function planConflictingExcelAlignDeletes(
  paymentNumbers: string[],
  excelAlignPrefix: string
): string[] {
  const pref = excelAlignPrefix.toLowerCase();
  const out: string[] = [];
  const seen = new Set<string>();
  for (const n of paymentNumbers) {
    const t = n.trim();
    if (!t.toLowerCase().startsWith(pref)) continue;
    if (seen.has(t)) continue;
    seen.add(t);
    out.push(t);
  }
  return out.sort();
}

export type OrphanOrderRow = {
  id: number;
  number: string;
  clientId: number;
  comment?: string | null;
};

/** SA delivered, SD sale-lines da yo‘q — bekor qilish (Qarzdorlik saqlanadi). */
export function planOrphanOrderCancels(
  delivered: OrphanOrderRow[],
  sdOrderNumbers: Set<string>,
  opts?: {
    keepComment?: (comment: string | null | undefined) => boolean;
  }
): OrphanOrderRow[] {
  const keep = opts?.keepComment ?? shouldKeepOrderComment;
  return delivered
    .filter((o) => {
      if (sdOrderNumbers.has(o.number)) return false;
      if (keep(o.comment)) return false;
      return true;
    })
    .sort((a, b) => a.id - b.id);
}

export type SdClientExpVote = {
  clientCode: string;
  expSdId: string;
};

/** Mijoz bo‘yicha eng ko‘p uchragan expeditor SD id. */
export function majorityExpeditorByClient(
  lines: Array<{ clientId?: string; expId?: string }>
): SdClientExpVote[] {
  const votes = new Map<string, Map<string, number>>();
  for (const l of lines) {
    const code = String(l.clientId ?? "")
      .trim()
      .slice(0, 32);
    const exp = String(l.expId ?? "")
      .trim()
      .toLowerCase();
    if (!code || !exp) continue;
    const m = votes.get(code) ?? new Map<string, number>();
    m.set(exp, (m.get(exp) ?? 0) + 1);
    votes.set(code, m);
  }
  const out: SdClientExpVote[] = [];
  for (const [clientCode, m] of votes) {
    const top = [...m.entries()].sort(
      (a, b) => b[1] - a[1] || a[0].localeCompare(b[0])
    )[0];
    if (!top) continue;
    out.push({ clientCode, expSdId: top[0] });
  }
  return out.sort((a, b) => a.clientCode.localeCompare(b.clientCode));
}

export type ExpeditorRemapPlan = {
  clientId: number;
  clientCode: string;
  toExpeditorId: number;
  fromExpeditorId: number | null;
};

export function planSdExpeditorRemaps(
  votes: SdClientExpVote[],
  clientByCode: Map<string, Array<{ id: number }>>,
  expBySdId: Map<string, number>,
  currentByClientId: Map<number, number | null>
): ExpeditorRemapPlan[] {
  const out: ExpeditorRemapPlan[] = [];
  for (const v of votes) {
    const toId = expBySdId.get(v.expSdId);
    if (toId == null) continue;
    const clients = clientByCode.get(v.clientCode) ?? [];
    for (const c of clients) {
      const from = currentByClientId.get(c.id) ?? null;
      if (from === toId) continue;
      out.push({
        clientId: c.id,
        clientCode: v.clientCode,
        toExpeditorId: toId,
        fromExpeditorId: from
      });
    }
  }
  return out;
}

/** Order comment: Qarzdorlik 2025 saqlanadi; qolganlari SD dan. */
export function shouldKeepOrderComment(saComment: string | null | undefined): boolean {
  return (saComment ?? "").trim() === "Qarzdorlik 2025";
}

export function planOrderCommentUpdates(
  rows: Array<{ number: string; saComment: string | null; sdComment: string }>
): Array<{ number: string; comment: string }> {
  const out: Array<{ number: string; comment: string }> = [];
  for (const r of rows) {
    if (shouldKeepOrderComment(r.saComment)) continue;
    const want = (r.sdComment ?? "").trim();
    const have = (r.saComment ?? "").trim();
    if (want === have) continue;
    out.push({ number: r.number, comment: want });
  }
  return out;
}
