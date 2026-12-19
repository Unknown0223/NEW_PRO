/**
 * Mobil ilova (agent / supervisor / expeditor) uchun test tenantda rol ruxsatlari.
 * Ishga tushirish: npx tsx scripts/ensure-mobile-role-permissions.ts [slug]
 */
import { prisma } from "../src/config/database";
import { derivePermissionModule } from "../src/modules/access/rbac.resolve";
import {
  ensureRoleByKey,
  ensureTenantRolesForRoleDefaults,
  syncTenantUserRolesFromProfile
} from "../src/modules/access/rbac.roles";

const MOBILE_PERMISSION_KEYS = [
  "orders.view",
  "orders.create",
  "orders.zakaz.spisok_zakazov",
  "orders.zakaz.prosmotr_zakaza",
  "orders.zakaz.sozdanie_zakaza",
  "clients.spisok_klientov",
  "clients.prosmotr_profilya_klienta",
  "staff.agent.konfiguratsii",
  "staff.agent.prosmotr_agenta",
  "warehouse.view",
  "dashboard.view",
  "dashboard.supervayzer",
  "dashboard.prodazhi"
] as const;

const MOBILE_ROLES = ["agent", "supervisor", "expeditor"] as const;

/** Mavjud rol ruxsatlarini o‘chirmaydi — faqat mobil kalitlarni qo‘shadi. */
async function ensureRoleHasMobilePermissions(tenantId: number, roleId: number): Promise<number> {
  const permissions = await Promise.all(
    MOBILE_PERMISSION_KEYS.map((key) =>
      prisma.permission.upsert({
        where: { tenant_id_key: { tenant_id: tenantId, key } },
        create: { tenant_id: tenantId, key, module: derivePermissionModule(key) },
        update: {}
      })
    )
  );
  const before = await prisma.rolePermission.count({ where: { role_id: roleId } });
  await prisma.rolePermission.createMany({
    data: permissions.map((p) => ({ role_id: roleId, permission_id: p.id })),
    skipDuplicates: true
  });
  const after = await prisma.rolePermission.count({ where: { role_id: roleId } });
  return after - before;
}

async function main() {
  const slug = (process.argv[2] ?? "test1").trim();
  const tenant = await prisma.tenant.findUnique({ where: { slug } });
  if (!tenant) {
    console.error(`Tenant topilmadi: ${slug}`);
    process.exit(1);
  }

  await ensureTenantRolesForRoleDefaults(tenant.id);
  await syncTenantUserRolesFromProfile(tenant.id);

  for (const roleKey of MOBILE_ROLES) {
    const role = await ensureRoleByKey(tenant.id, roleKey);
    const added = await ensureRoleHasMobilePermissions(tenant.id, role.id);
    const total = await prisma.rolePermission.count({ where: { role_id: role.id } });
    console.log(`✓ ${slug} / ${roleKey}: +${added} (jami ${total})`);
  }

  console.log("\nTayyor. Mobil ilovada qayta login qiling.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
