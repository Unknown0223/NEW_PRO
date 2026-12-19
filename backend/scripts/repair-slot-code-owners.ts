/**
 * Smart-kod egasi slotda bo‘lsin: codesiz «egallovchi»ni olib tashlash.
 * Masalan PMFAR003 ← Tulkinov (Sultonov siqib chiqargan).
 *
 * npx tsx scripts/repair-slot-code-owners.ts
 * npx tsx scripts/repair-slot-code-owners.ts --dry
 */
import { PrismaClient } from "@prisma/client";
import { planSlotOwnerRestores } from "../src/modules/work-slots/work-slots-code-owner.pure";
import { assignUserToSlot } from "../src/modules/work-slots/work-slots.assign";

const prisma = new PrismaClient();
const TENANT = 1;
const DRY = process.argv.includes("--dry");

async function main() {
  const slots = await prisma.workSlot.findMany({
    where: {
      tenant_id: TENANT,
      deleted_at: null,
      is_active: true,
      slot_code: { not: "" }
    },
    select: { id: true, slot_code: true, label: true, branch_code: true }
  });

  const rows = [];
  for (const s of slots) {
    const link = await prisma.slotUserLink.findFirst({
      where: { tenant_id: TENANT, slot_id: s.id, ended_at: null },
      select: { user_id: true }
    });
    const linked = link
      ? await prisma.user.findFirst({
          where: { id: link.user_id, tenant_id: TENANT },
          select: { id: true, code: true, name: true }
        })
      : null;
    const owner = await prisma.user.findFirst({
      where: { tenant_id: TENANT, code: s.slot_code },
      select: { id: true, name: true, code: true, is_active: true }
    });
    rows.push({
      slotId: s.id,
      slotCode: s.slot_code,
      linkedUserId: linked?.id ?? null,
      linkedUserCode: linked?.code ?? null,
      ownerUserId: owner?.id ?? null,
      meta: {
        branch: s.branch_code,
        linkedName: linked?.name ?? null,
        ownerName: owner?.name ?? null,
        ownerActive: owner?.is_active ?? null
      }
    });
  }

  const plan = planSlotOwnerRestores(rows);
  const report: Array<Record<string, unknown>> = [];

  for (const p of plan) {
    const row = rows.find((r) => r.slotId === p.slotId)!;
    report.push({
      action: "restore",
      slot: row.slotCode,
      branch: row.meta.branch,
      restoreId: p.restoreUserId,
      restoreName: row.meta.ownerName,
      dropId: p.dropUserId,
      dropName: row.meta.linkedName
    });
    if (DRY) continue;

    if (row.meta.ownerActive === false) {
      await prisma.user.update({
        where: { id: p.restoreUserId },
        data: { is_active: true, dismissed_at: null, app_access: true }
      });
    }

    await assignUserToSlot(
      TENANT,
      p.slotId,
      p.restoreUserId,
      null,
      "repair: restore smart-code owner",
      { force: true }
    );

    await prisma.workSlot.update({
      where: { id: p.slotId },
      data: { label: (row.meta.ownerName || row.slotCode).slice(0, 120) }
    });

    if (p.dropUserId) {
      const drop = await prisma.user.findFirst({
        where: { id: p.dropUserId, tenant_id: TENANT },
        select: { id: true, code: true, name: true }
      });
      const orders = await prisma.order.count({
        where: {
          tenant_id: TENANT,
          OR: [{ agent_id: p.dropUserId }, { expeditor_user_id: p.dropUserId }]
        }
      });
      const clients = await prisma.client.count({
        where: { tenant_id: TENANT, agent_id: p.dropUserId }
      });
      // Codesiz va jarayonsiz egallovchi — nofaol
      if (drop && !drop.code?.trim() && orders === 0 && clients === 0) {
        await prisma.slotUserLink.updateMany({
          where: { tenant_id: TENANT, user_id: drop.id, ended_at: null },
          data: { ended_at: new Date() }
        });
        await prisma.user.update({
          where: { id: drop.id },
          data: {
            is_active: false,
            app_access: false,
            can_authorize: false,
            filter_visible: false,
            dismissed_at: new Date(),
            login: `deleted_usurp_${drop.id}`.slice(0, 64),
            code: `DEL-${drop.id}`.slice(0, 64)
          }
        });
        report.push({ action: "deactivate_usurper", id: drop.id, name: drop.name });
      }
    }
  }

  console.log(JSON.stringify({ dry: DRY, planned: plan.length, report }, null, 2));
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
