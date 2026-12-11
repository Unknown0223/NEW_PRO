/**
 * Andijon / Namangan / Qoqon: SalesDoc import dublikatlari vs roster kodlari.
 */
import {
  areSameSalesDocPersonName,
  normalizeSalesDocPersonName
} from "../../src/modules/payments/salesdoc-staff-user-maps.pure";
import { isTombstonedStaffIdentity } from "../../src/modules/staff/staff-tombstone.pure";

export { isTombstonedStaffIdentity };

/** «Xojiyev Xojiyev Akram» → «xojiyev akram» */
export function collapseDuplicateNameTokens(name: string): string {
  const tokens = normalizeSalesDocPersonName(name).split(" ").filter(Boolean);
  const out: string[] = [];
  for (const t of tokens) {
    if (out[out.length - 1] === t) continue;
    out.push(t);
  }
  return out.join(" ");
}

function tokenDist(a: string, b: string): number {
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

export function areSameBranchStaffName(a: string, b: string): boolean {
  if (areSameSalesDocPersonName(a, b)) return true;
  const ca = collapseDuplicateNameTokens(a);
  const cb = collapseDuplicateNameTokens(b);
  if (!ca || !cb) return false;
  if (ca === cb) return true;
  if (areSameSalesDocPersonName(ca, cb)) return true;
  const ta = ca.split(" ").filter(Boolean);
  const tb = cb.split(" ").filter(Boolean);
  if (ta.length < 2 || tb.length < 2 || ta.length !== tb.length) return false;
  // Familiya va ism ±1 belgi (Akrom/Akram)
  return ta.every((t, i) => tokenDist(t, tb[i]!) <= 1);
}

const ROSTER_CODE_RE =
  /^(PMAND|PMNAM|PMQQ|ANDEX|NAMEX|QQEX|ANDSV|NAMSV)\d{3}$/i;

export function isRosterStaffCode(code: string | null | undefined): boolean {
  return ROSTER_CODE_RE.test((code ?? "").trim());
}

export function isSalesDocImportStaffCode(code: string | null | undefined): boolean {
  const c = (code ?? "").trim().toUpperCase();
  if (!c) return false;
  if (c.startsWith("SD-") || c.startsWith("SDU-")) return true;
  if (/^DEL-\d+$/i.test(c)) return true;
  return false;
}

export function planBranchStaffKeeperScore(input: {
  code: string | null | undefined;
  isActive: boolean;
  orders: number;
  clients: number;
}): number {
  const roster = isRosterStaffCode(input.code) ? 1_000_000 : 0;
  const active = input.isActive ? 10_000 : 0;
  return roster + active + input.orders * 10 + input.clients;
}

export type BranchStaffMergeCandidate = {
  id: number;
  name: string;
  code: string | null;
  isActive: boolean;
  orders: number;
  clients: number;
};

/** Bir xil odam → roster kodini saqlash; jarayon (zakaz/mijoz) ikkinchi daraja. */
export function planBranchStaffMerges(
  users: BranchStaffMergeCandidate[]
): Array<{ keepId: number; dropIds: number[] }> {
  const alive = [...users].sort(
    (a, b) => planBranchStaffKeeperScore(b) - planBranchStaffKeeperScore(a) || a.id - b.id
  );
  const used = new Set<number>();
  const out: Array<{ keepId: number; dropIds: number[] }> = [];
  for (let i = 0; i < alive.length; i++) {
    const keep = alive[i]!;
    if (used.has(keep.id)) continue;
    const dropIds: number[] = [];
    for (let j = i + 1; j < alive.length; j++) {
      const other = alive[j]!;
      if (used.has(other.id)) continue;
      if (!areSameBranchStaffName(keep.name, other.name)) continue;
      dropIds.push(other.id);
      used.add(other.id);
    }
    if (!dropIds.length) continue;
    used.add(keep.id);
    out.push({ keepId: keep.id, dropIds });
  }
  return out;
}

/** Roster slot bor bo‘lsa SD/SDU/ANEX/A-ANDIJON orphanlari o‘chiriladi. */
export function planOrphanBranchSlotCodes(
  slots: Array<{ slot_code: string; label: string | null }>,
  rosterCodes: Set<string>
): string[] {
  const rosterUpper = new Set([...rosterCodes].map((c) => c.toUpperCase()));
  const out: string[] = [];
  for (const s of slots) {
    const code = s.slot_code.trim();
    const upper = code.toUpperCase();
    if (rosterUpper.has(upper)) continue;
    if (
      upper.startsWith("SD-") ||
      upper.startsWith("SDU-") ||
      /^ANEX\d{3}$/i.test(upper) ||
      /^A-(ANDIJON|NAMANGAN|QOQON)-/i.test(upper) ||
      (!s.label?.trim() && /^PMNAM0(08|09|11)$/i.test(upper)) ||
      /^PMAND100$/i.test(upper) ||
      /^PMNAM(001|100)$/i.test(upper)
    ) {
      out.push(code);
    }
  }
  return out;
}

export { areSameSalesDocPersonName };

/** SalesDoc odam → bazadagi mavjud hodim (roster afzal). */
export function pickExistingStaffUserId(
  person: { name: string; role: string },
  existing: Array<{ id: number; name: string; role: string | null; code: string | null }>
): number | null {
  const want = person.role.toLowerCase();
  const roleOk = (role: string | null) => {
    const r = (role ?? "").toLowerCase();
    if (want === "supervisor") return r === "supervisor" || r === "operator";
    return r === want;
  };
  const matches = existing.filter(
    (u) =>
      roleOk(u.role) &&
      areSameBranchStaffName(u.name, person.name) &&
      !isTombstonedStaffIdentity(u)
  );
  if (!matches.length) return null;
  matches.sort(
    (a, b) =>
      Number(isRosterStaffCode(b.code)) - Number(isRosterStaffCode(a.code)) || a.id - b.id
  );
  return matches[0]!.id;
}
