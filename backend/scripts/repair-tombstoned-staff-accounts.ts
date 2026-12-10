/**
 * Prod: DEL-/deleted_ chalkashligini yopadi.
 *
 * Default (`--apply` bo‘lmasa) — dry-run.
 * `--apply` yolg‘iz — **safe**: faol DEL- yozuvlarga tegmaydi (slotdan yechmaydi).
 * `--apply --deactivate-active-tombstones` — eski xulq: faol tombstonelarni nofaol + link yopish.
 * `--apply --revive-active-tombstones` — oxirgi slot smart-kodiga kodni tiklash (link ochmaydi).
 *
 *   npx tsx scripts/repair-tombstoned-staff-accounts.ts
 *   npx tsx scripts/repair-tombstoned-staff-accounts.ts --apply
 *   npx tsx scripts/repair-tombstoned-staff-accounts.ts --apply --revive-active-tombstones
 *   npx tsx scripts/repair-tombstoned-staff-accounts.ts --apply --deactivate-active-tombstones
 */
import { prisma } from "../src/config/database";
import {
  isTombstonedStaffIdentity,
  planTombstoneRepairAction,
  type TombstoneRepairMode
} from "../src/modules/staff/staff-tombstone.pure";

const TENANT = 1;
const APPLY = process.argv.includes("--apply");
const hasFlag = (...names: string[]) => names.some((n) => process.argv.includes(n));
const mode: TombstoneRepairMode = hasFlag(
  "--deactivate-active-tombstones",
  "deactivate-active-tombstones"
)
  ? "deactivate-active-tombstones"
  : hasFlag("--revive-active-tombstones", "revive-active-tombstones")
    ? "revive-active-tombstones"
    : "safe";

async function lastSlotCodeForUser(userId: number): Promise<string | null> {
  const link = await prisma.slotUserLink.findFirst({
    where: { tenant_id: TENANT, user_id: userId },
    orderBy: [{ ended_at: "desc" }, { id: "desc" }],
    select: { slot: { select: { slot_code: true } } }
  });
  const code = link?.slot?.slot_code?.trim() ?? "";
  return code || null;
}

async function main() {
  const users = await prisma.user.findMany({
    where: { tenant_id: TENANT },
    select: {
      id: true,
      code: true,
      login: true,
      name: true,
      is_active: true,
      app_access: true,
      dismissed_at: true
    }
  });

  const candidates = users.filter(
    (u) =>
      (u.is_active && isTombstonedStaffIdentity(u)) || (u.is_active && u.dismissed_at != null)
  );

  const report = {
    apply: APPLY,
    mode,
    targets: [] as Array<{
      id: number;
      code: string | null;
      login: string;
      name: string | null;
      action: string;
      reviveCode?: string | null;
    }>,
    closedLinks: 0,
    revokedTokens: 0,
    deactivated: 0,
    revived: 0,
    skipped: 0
  };

  for (const u of candidates) {
    const action = planTombstoneRepairAction({
      isActive: u.is_active,
      isTombstoned: isTombstonedStaffIdentity(u),
      hasDismissedAt: u.dismissed_at != null,
      mode
    });
    const reviveCode = action === "revive" ? await lastSlotCodeForUser(u.id) : null;
    report.targets.push({
      id: u.id,
      code: u.code,
      login: u.login,
      name: u.name,
      action: action === "revive" && !reviveCode ? "skip(no-slot-code)" : action,
      reviveCode
    });

    if (!APPLY) continue;
    if (action === "skip") {
      report.skipped += 1;
      continue;
    }
    if (action === "revive") {
      if (!reviveCode) {
        report.skipped += 1;
        continue;
      }
      const taken = await prisma.user.findFirst({
        where: { tenant_id: TENANT, code: reviveCode, NOT: { id: u.id } },
        select: { id: true }
      });
      if (taken) {
        report.skipped += 1;
        continue;
      }
      await prisma.user.update({
        where: { id: u.id },
        data: {
          code: reviveCode,
          is_active: true,
          dismissed_at: null
        }
      });
      report.revived += 1;
      continue;
    }

    const links = await prisma.slotUserLink.updateMany({
      where: { tenant_id: TENANT, user_id: u.id, ended_at: null },
      data: { ended_at: new Date(), note: "repair-tombstoned-staff-accounts" }
    });
    report.closedLinks += links.count;
    const tokens = await prisma.refreshToken.updateMany({
      where: { user_id: u.id, revoked_at: null },
      data: { revoked_at: new Date() }
    });
    report.revokedTokens += tokens.count;
    await prisma.user.update({
      where: { id: u.id },
      data: {
        is_active: false,
        app_access: false,
        can_authorize: false,
        filter_visible: false,
        dismissed_at: u.dismissed_at ?? new Date()
      }
    });
    report.deactivated += 1;
  }

  console.log(JSON.stringify(report, null, 2));
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});
