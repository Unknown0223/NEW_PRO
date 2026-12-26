/** Excel «Экспедитор» nomi → SA user id (pure). */

export function primaryExcelExpeditorName(raw: string): string {
  return raw.split(/[,;|/]/)[0]?.trim() ?? "";
}

export function buildExpeditorNameToUserId(
  users: Array<{ id: number; name: string | null; role?: string | null; is_active?: boolean | null }>
): Map<string, number> {
  const out = new Map<string, number>();
  const ranked = [...users].sort((a, b) => {
    const ra = a.role === "expeditor" ? 0 : 1;
    const rb = b.role === "expeditor" ? 0 : 1;
    if (ra !== rb) return ra - rb;
    const aa = a.is_active === false ? 1 : 0;
    const bb = b.is_active === false ? 1 : 0;
    return aa - bb;
  });
  for (const u of ranked) {
    const n = (u.name ?? "").trim().toLowerCase();
    if (!n || out.has(n)) continue;
    out.set(n, u.id);
  }
  return out;
}

export function planExcelExpeditorRemaps(
  rows: Array<{ code: string; expeditor: string }>,
  clientByCode: Map<string, Array<{ id: number }>>,
  expByName: Map<string, number>,
  currentByClientId: Map<number, number | null>
): Array<{
  clientId: number;
  clientCode: string;
  toExpeditorId: number;
  fromExpeditorId: number | null;
}> {
  const out: Array<{
    clientId: number;
    clientCode: string;
    toExpeditorId: number;
    fromExpeditorId: number | null;
  }> = [];
  const seen = new Set<string>();
  for (const r of rows) {
    const code = r.code.slice(0, 32);
    if (seen.has(code)) continue;
    const name = primaryExcelExpeditorName(r.expeditor).toLowerCase();
    if (!name) continue;
    seen.add(code);
    const toId = expByName.get(name);
    if (toId == null) continue;
    const clients = clientByCode.get(code) ?? [];
    for (const c of clients) {
      const from = currentByClientId.get(c.id) ?? null;
      if (from === toId) continue;
      out.push({
        clientId: c.id,
        clientCode: code,
        toExpeditorId: toId,
        fromExpeditorId: from
      });
    }
  }
  return out;
}
