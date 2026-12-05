/**
 * Prod: DEL-/deleted_ va is_active+dismissed_at chalkashligini yopadi.
 *   npx tsx scripts/repair-tombstoned-staff-accounts.ts           # dry-run
 *   npx tsx scripts/repair-tombstoned-staff-accounts.ts --apply
 */
import { prisma } from "../src/config/database";
import { isTombstonedStaffIdentity } from "../src/modules/staff/staff-tombstone.pure";

const TENANT = 1;
const APPLY = process.argv.includes("--apply");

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

  const targets = users.filter(
    (u) =>
      (u.is_active && isTombstonedStaffIdentity(u)) ||
      (u.is_active && u.dismissed_at != null)
  );

  const report = {
    apply: APPLY,
    targets: targets.map((u) => ({
      id: u.id,
      code: u.code,
      login: u.login,
      name: u.name,
      dismissed_at: u.dismissed_at,
      tombstone: isTombstonedStaffIdentity(u)
    })),
    closedLinks: 0,
    revokedTokens: 0,
    deactivated: 0
  };

  for (const u of targets) {
    if (!APPLY) continue;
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
