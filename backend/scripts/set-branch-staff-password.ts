/**
 * Andijon / Namangan / Qoqon filial xodimlariga bir xil parol.
 * npx tsx scripts/set-branch-staff-password.ts [parol]
 * Default parol: unknown (yoki SALESDOC_STAFF_PASSWORD).
 */
import bcrypt from "bcryptjs";
import { prisma } from "../src/config/database";

const ALL_BRANCHES = ["Andijon", "Namangan", "Qoqon", "Qo'qon", "Kokand"] as const;
const only = (process.env.SALESDOC_ONLY ?? "").trim().toLowerCase();

async function main() {
  const password =
    process.argv[2]?.trim() || process.env.SALESDOC_STAFF_PASSWORD?.trim() || "unknown";
  const hash = bcrypt.hashSync(password, 8);
  const branchFilter = only
    ? only.startsWith("qoq") || only === "kokand"
      ? [{ branch: { contains: "Qoq", mode: "insensitive" as const } }, { branch: { contains: "Kokand", mode: "insensitive" as const } }]
      : [{ branch: { contains: only, mode: "insensitive" as const } }]
    : [
        { branch: { in: [...ALL_BRANCHES] } },
        { branch: { contains: "Andijon", mode: "insensitive" as const } },
        { branch: { contains: "Namangan", mode: "insensitive" as const } },
        { branch: { contains: "Qoq", mode: "insensitive" as const } },
        { branch: { contains: "Kokand", mode: "insensitive" as const } }
      ];
  const users = await prisma.user.findMany({
    where: {
      tenant_id: 1,
      role: { not: "admin" },
      OR: branchFilter
    },
    select: { id: true, login: true, name: true, role: true, branch: true }
  });
  let updated = 0;
  for (const u of users) {
    await prisma.user.update({
      where: { id: u.id },
      data: { password_hash: hash, must_change_password: false, is_active: true, app_access: true }
    });
    updated += 1;
  }
  console.log(
    JSON.stringify(
      {
        passwordLength: password.length,
        updated,
        sample: users.slice(0, 15).map((u) => ({
          login: u.login,
          role: u.role,
          branch: u.branch,
          name: u.name
        }))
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
