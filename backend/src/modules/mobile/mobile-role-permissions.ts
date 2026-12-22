import { prisma } from "../../config/database";
import { derivePermissionModule } from "../access/rbac.resolve";
import { ensureRoleByKey, ensureTenantRolesForRoleDefaults } from "../access/rbac.roles";

/** Mobil ilova API uchun minimal RBAC kalitlari (agent / supervisor / expeditor). */
export const MOBILE_ROLE_PERMISSION_KEYS = [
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

export const MOBILE_APP_ROLES = ["agent", "supervisor", "expeditor"] as const;

/** Tenant uchun mobil rollar ruxsatlarini kafolatlaydi (idempotent, mavjudlarni o‘chirmaydi). */
export async function ensureMobileRolePermissions(tenantId: number): Promise<void> {
  await ensureTenantRolesForRoleDefaults(tenantId);
  for (const roleKey of MOBILE_APP_ROLES) {
    const role = await ensureRoleByKey(tenantId, roleKey);
    const permissions = await Promise.all(
      MOBILE_ROLE_PERMISSION_KEYS.map((key) =>
        prisma.permission.upsert({
          where: { tenant_id_key: { tenant_id: tenantId, key } },
          create: { tenant_id: tenantId, key, module: derivePermissionModule(key) },
          update: {}
        })
      )
    );
    await prisma.rolePermission.createMany({
      data: permissions.map((p) => ({ role_id: role.id, permission_id: p.id })),
      skipDuplicates: true
    });
  }
}
