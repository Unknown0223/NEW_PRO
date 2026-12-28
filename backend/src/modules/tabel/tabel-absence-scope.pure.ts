/** Jamoa arizalarini ko‘ra olmasa, ro‘yxat faqat o‘zini qaytaradi. */
export function tabelAbsenceScopeUserId(opts: {
  actorId: number;
  requestedUserId?: number;
  canSeeTeam: boolean;
}): number | undefined {
  if (!opts.canSeeTeam) return opts.actorId;
  return opts.requestedUserId;
}
