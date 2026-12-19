import type { loadSalesDoc } from "./salesdoc-andijon-load";

type StaffBundle = ReturnType<typeof loadSalesDoc>["staff"];

export function buildSalesDocNameBySdId(staff: StaffBundle): Map<string, string> {
  const nameBySdId = new Map<string, string>();
  for (const list of [staff.users, staff.agents, staff.expeditors, staff.supervisors]) {
    for (const person of list ?? []) {
      if (person?.id && person?.name) nameBySdId.set(String(person.id), String(person.name).trim());
    }
  }
  return nameBySdId;
}

export function buildSalesDocUserIdBySdId(
  users: Array<{ id: number; code: string | null }>,
  branchHint: string
): Map<string, number> {
  const hint = branchHint.toLowerCase().replace(/[''`ʻʼ‘’]/g, "").slice(0, 3);
  const userIdBySdId = new Map<string, number>();
  const rankOf = (code: string): number => {
    const c = code.toLowerCase();
    if (c.startsWith("us-")) return 3;
    if (c.includes("sd-") && c.includes(hint)) return 2;
    if (c.includes("sd-")) return 1;
    return 0;
  };
  const ranks = new Map<string, number>();
  for (const u of users) {
    const code = (u.code ?? "").trim();
    const m = /d0_\d+/i.exec(code);
    if (!m) continue;
    const sd = m[0].toLowerCase();
    const rank = rankOf(code);
    const prev = ranks.get(sd) ?? -1;
    if (rank > prev || (rank === prev && !userIdBySdId.has(sd))) {
      ranks.set(sd, rank);
      userIdBySdId.set(sd, u.id);
    }
  }
  return userIdBySdId;
}
