/** «Что изменится»: jamoa va qarz (sof). */

export type PreviewTeamUser = {
  id: number;
  role: string;
  manager_user_id: number | null;
  supervisor_user_id: number | null;
};

/** Bevosita bo'ysunuvchilar: `manager_user_id`, agentda bo'sh bo'lsa `supervisor_user_id`. */
export function previewTeamCount(userId: number, users: readonly PreviewTeamUser[]): number {
  return users.filter((u) => {
    if (u.id === userId) return false;
    if (u.manager_user_id != null) return u.manager_user_id === userId;
    return u.role === "agent" && u.supervisor_user_id === userId;
  }).length;
}

/** Manfiy balans — qarz. Musbat va nol hisobga olinmaydi. */
export function previewDebtFromBalances(balances: readonly number[]): { clients: number; amount: number } {
  let clients = 0;
  let amount = 0;
  for (const b of balances) {
    if (b < 0) {
      clients++;
      amount += -b;
    }
  }
  return { clients, amount: Math.round(amount * 100) / 100 };
}
