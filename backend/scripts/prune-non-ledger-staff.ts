/**
 * Faqat agent / supervisor / expeditor + zakaz/to‘lov/mijoz bog‘langan
 * operator/web hodimlarini qoldiradi. admin/director ham qoladi (kirish).
 * source_created_by matn ismlari o‘zgarishsiz qoladi.
 *
 * npx tsx scripts/prune-non-ledger-staff.ts [--apply]
 */
import { prisma } from "../src/config/database";

const TENANT = 1;
const APPLY = process.argv.includes("--apply");
const KEEP_ROLES = new Set([
  "agent",
  "supervisor",
  "expeditor",
  "admin",
  "director"
]);

async function main() {
  const users = await prisma.user.findMany({
    where: { tenant_id: TENANT },
    select: {
      id: true,
      role: true,
      name: true,
      code: true,
      is_active: true,
      supervisor_user_id: true,
      login: true
    }
  });

  const keep = new Set<number>();
  for (const u of users) {
    if (KEEP_ROLES.has((u.role ?? "").toLowerCase())) keep.add(u.id);
  }

  const refs = await prisma.$queryRaw<Array<{ uid: number }>>`
    SELECT DISTINCT uid FROM (
      SELECT agent_id AS uid FROM orders
      WHERE tenant_id = ${TENANT} AND agent_id IS NOT NULL
      UNION
      SELECT expeditor_user_id FROM orders
      WHERE tenant_id = ${TENANT} AND expeditor_user_id IS NOT NULL
      UNION
      SELECT consignment_moved_by_user_id FROM orders
      WHERE tenant_id = ${TENANT} AND consignment_moved_by_user_id IS NOT NULL
      UNION
      SELECT ledger_agent_id FROM client_payments
      WHERE tenant_id = ${TENANT} AND ledger_agent_id IS NOT NULL AND deleted_at IS NULL
      UNION
      SELECT expeditor_user_id FROM client_payments
      WHERE tenant_id = ${TENANT} AND expeditor_user_id IS NOT NULL AND deleted_at IS NULL
      UNION
      SELECT created_by_user_id FROM client_payments
      WHERE tenant_id = ${TENANT} AND created_by_user_id IS NOT NULL AND deleted_at IS NULL
      UNION
      SELECT agent_id FROM clients
      WHERE tenant_id = ${TENANT} AND agent_id IS NOT NULL
      UNION
      SELECT agent_id FROM client_agent_assignments
      WHERE tenant_id = ${TENANT} AND agent_id IS NOT NULL
      UNION
      SELECT expeditor_user_id FROM client_agent_assignments
      WHERE tenant_id = ${TENANT} AND expeditor_user_id IS NOT NULL
    ) t
    WHERE uid IS NOT NULL
  `;
  for (const r of refs) keep.add(Number(r.uid));

  let grew = true;
  while (grew) {
    grew = false;
    for (const u of users) {
      if (!keep.has(u.id)) continue;
      if (u.supervisor_user_id && !keep.has(u.supervisor_user_id)) {
        keep.add(u.supervisor_user_id);
        grew = true;
      }
    }
  }

  const drop = users.filter((u) => !keep.has(u.id));
  const byRole: Record<string, number> = {};
  for (const u of drop) {
    const r = u.role ?? "?";
    byRole[r] = (byRole[r] ?? 0) + 1;
  }
  const keepByRole: Record<string, number> = {};
  for (const u of users.filter((x) => keep.has(x.id))) {
    const r = u.role ?? "?";
    keepByRole[r] = (keepByRole[r] ?? 0) + 1;
  }

  console.log(
    JSON.stringify(
      {
        apply: APPLY,
        total: users.length,
        keep: keep.size,
        keep_by_role: keepByRole,
        drop: drop.length,
        drop_by_role: byRole,
        drop_sample: drop.slice(0, 15).map((u) => ({
          id: u.id,
          role: u.role,
          name: u.name,
          code: u.code
        }))
      },
      null,
      2
    )
  );

  if (!APPLY || !drop.length) return;

  const dropIds = drop.map((u) => u.id);

  await prisma.$executeRaw`
    UPDATE users SET supervisor_user_id = NULL
    WHERE tenant_id = ${TENANT}
      AND supervisor_user_id = ANY(${dropIds}::int[])
  `;

  for (const u of drop) {
    await prisma.user.update({
      where: { id: u.id },
      data: {
        is_active: false,
        filter_visible: false,
        app_access: false,
        login: `disabled_${u.id}_${Date.now()}`,
        password_hash: "!",
        code: null
      }
    });
  }

  // Tabel day_records — orphan FK tozalash (user soft-clear qolinadi)
  const attDel = await prisma.$executeRaw`
    DELETE FROM attendance_day_records
    WHERE user_id = ANY(${dropIds}::int[])
  `;
  const punchDel = await prisma.$executeRaw`
    DELETE FROM attendance_punches
    WHERE user_id = ANY(${dropIds}::int[])
  `.catch(() => 0);

  // Hard DELETE qilmaymiz — operator/web akkauntlar tiklab bo‘lmaydigan darajada yo‘qoladi.
  // Soft-clear yuqorida login/parolni o‘chirgan; FK tarix saqlanadi.
  console.log(
    JSON.stringify({
      attendance_day_deleted: Number(attDel),
      punch_deleted: Number(punchDel),
      hard_deleted: 0,
      note: "hard delete disabled; soft-clear only"
    })
  );

  const remaining = await prisma.user.groupBy({
    by: ["role"],
    where: { tenant_id: TENANT },
    _count: true
  });
  console.log(
    JSON.stringify(
      {
        soft_cleared: dropIds.length,
        hard_deleted: 0,
        remaining_total: await prisma.user.count({
          where: { tenant_id: TENANT }
        }),
        remaining_active: await prisma.user.count({
          where: { tenant_id: TENANT, is_active: true }
        }),
        remaining_by_role: Object.fromEntries(
          remaining.map((r) => [r.role, r._count])
        )
      },
      null,
      2
    )
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
