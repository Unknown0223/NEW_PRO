/**
 * Andijon/Namangan/Qoqon omborlarida faqat agent + SVR (SD …-op-…) qoldiriladi.
 * npx tsx scripts/deactivate-non-agent-svr-staff.ts
 */
import { prisma } from "../src/config/database";

const TENANT = 1;
const WH_CODES = ["001", "f2-WH", "f5-WH"];

async function main() {
  const whs = await prisma.warehouse.findMany({
    where: { tenant_id: TENANT, code: { in: WH_CODES } },
    select: { id: true, code: true, name: true }
  });
  if (!whs.length) throw new Error("ombor topilmadi");
  const whIds = whs.map((w) => w.id);

  const branchNames = whs.map((w) => w.name);
  const users = await prisma.user.findMany({
    where: {
      tenant_id: TENANT,
      OR: [{ warehouse_id: { in: whIds } }, { branch: { in: branchNames } }]
    },
    select: { id: true, login: true, role: true, code: true, name: true, warehouse_id: true, is_active: true }
  });

  const keep: number[] = [];
  const drop: number[] = [];
  for (const u of users) {
    const login = (u.login || "").toLowerCase();
    if (login === "admin") {
      keep.push(u.id);
      continue;
    }
    const code = u.code || "";
    const isAgent = u.role === "agent";
    // SVR: Prisma role `supervisor` yoki SD importdagi operator (…-op-…)
    const isSvr =
      u.role === "supervisor" ||
      (u.role === "operator" && /SD-.*-op-/i.test(code));
    if (isAgent || isSvr) keep.push(u.id);
    else drop.push(u.id);
  }

  let deactivated = 0;
  for (let i = 0; i < drop.length; i += 200) {
    const chunk = drop.slice(i, i + 200);
    deactivated += (
      await prisma.user.updateMany({
        where: { id: { in: chunk } },
        data: { is_active: false, app_access: false }
      })
    ).count;
  }

  let activated = 0;
  for (let i = 0; i < keep.length; i += 200) {
    const chunk = keep.slice(i, i + 200);
    activated += (
      await prisma.user.updateMany({
        where: { id: { in: chunk } },
        data: { is_active: true, app_access: true }
      })
    ).count;
  }

  console.log(
    JSON.stringify({
      warehouses: whs,
      scanned: users.length,
      keep: keep.length,
      drop: drop.length,
      deactivated,
      activated
    })
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
