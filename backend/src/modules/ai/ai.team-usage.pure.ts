/**
 * Jamoa sarfi — sof agregatsiya (Faza 3.1).
 *
 * Audit qatorlaridan foydalanuvchi bo‘yicha hisob: nechta savol, tasdiq,
 * eksport va rad etish. Kunlik dinamika ham shu yerda yasaladi.
 */

export type TeamUsageRow = {
  actorId: number | null;
  login: string | null;
  action: string;
  createdAt: string;
};

export type TeamUserUsage = {
  id: number | null;
  login: string;
  ask: number;
  confirm: number;
  export: number;
  denied: number;
  total: number;
  share: number;
  lastAt: string | null;
};

export type TeamDailyUsage = { date: string; ask: number; confirm: number };

export type TeamUsage = {
  totals: { ask: number; confirm: number; export: number; denied: number };
  users: TeamUserUsage[];
  daily: TeamDailyUsage[];
  activeUsers: number;
};

export type TeamUsageOptions = {
  /** Necha kun orqaga (standart 30). */
  days?: number;
  now?: Date;
  /** Foydalanuvchi nomlari (id → login) — audit qatorida bo‘lmasa. */
  logins?: Map<number, string>;
};

const DAY = 86_400_000;

function dayOf(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

/** Sanani kunlar ro‘yxatiga to‘ldiradi (bo‘sh kunlar ham ko‘rinadi). */
function emptyDays(days: number, now: Date): string[] {
  const list: string[] = [];
  const base = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  for (let i = days - 1; i >= 0; i -= 1) {
    list.push(new Date(base - i * DAY).toISOString().slice(0, 10));
  }
  return list;
}

export function aggregateTeamUsage(rows: ReadonlyArray<TeamUsageRow>, options: TeamUsageOptions = {}): TeamUsage {
  const days = Math.min(90, Math.max(1, options.days ?? 30));
  const now = options.now ?? new Date();
  const totals = { ask: 0, confirm: 0, export: 0, denied: 0 };
  const byUser = new Map<string, TeamUserUsage>();
  const perDay = new Map<string, TeamDailyUsage>();
  for (const date of emptyDays(days, now)) {
    perDay.set(date, { date, ask: 0, confirm: 0 });
  }

  for (const row of rows) {
    const key = row.actorId ? `u${row.actorId}` : "sys";
    const login =
      row.login ??
      (row.actorId ? (options.logins?.get(row.actorId) ?? `#${row.actorId}`) : "tizim");
    const user =
      byUser.get(key) ??
      ({
        id: row.actorId,
        login,
        ask: 0,
        confirm: 0,
        export: 0,
        denied: 0,
        total: 0,
        share: 0,
        lastAt: null
      } satisfies TeamUserUsage);

    if (row.action === "ai.ask") {
      user.ask += 1;
      totals.ask += 1;
    } else if (row.action === "ai.confirm") {
      user.confirm += 1;
      totals.confirm += 1;
    } else if (row.action === "ai.export") {
      user.export += 1;
      totals.export += 1;
    } else if (row.action === "ai.denied") {
      user.denied += 1;
      totals.denied += 1;
    }
    user.total = user.ask + user.confirm + user.export + user.denied;
    if (!user.lastAt || row.createdAt > user.lastAt) user.lastAt = row.createdAt;
    byUser.set(key, user);

    const date = dayOf(row.createdAt);
    const bucket = perDay.get(date);
    if (bucket) {
      if (row.action === "ai.ask") bucket.ask += 1;
      if (row.action === "ai.confirm") bucket.confirm += 1;
    }
  }

  const grand = totals.ask + totals.confirm + totals.export + totals.denied;
  const users = [...byUser.values()]
    .map((user) => ({ ...user, share: grand > 0 ? Math.round((user.total / grand) * 100) : 0 }))
    .sort((a, b) => b.total - a.total);

  return {
    totals,
    users,
    daily: [...perDay.values()],
    activeUsers: users.length
  };
}

/** Eng faol xodim (dashboard sarlavhasi uchun). */
export function topUser(usage: TeamUsage): TeamUserUsage | null {
  return usage.users[0] ?? null;
}
