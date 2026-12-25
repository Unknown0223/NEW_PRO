import { prisma } from "../../config/database";
import { notifyUsers, userDisplayName } from "./staff-transfer.notify";
import { probationEndDate, probationReminderDue } from "./staff-transfer-payroll.pure";
import { formatStaffTransferDateRu } from "./staff-transfer-role-label.pure";

/** Kunlik: sinov muddati tugashiga 7 kun qolganda va tugaganda bir martadan eslatma (tizim ichida). */
export async function sendProbationReminders(now = new Date()): Promise<{ ending: number; ended: number }> {
  const rows = await prisma.staffTransferRequest.findMany({
    where: {
      status: "applied",
      probation_days: { gt: 0 },
      OR: [{ probation_reminded_at: null }, { probation_ended_notified_at: null }]
    },
    take: 1000
  });
  let ending = 0;
  let ended = 0;
  for (const r of rows) {
    const end = probationEndDate(r.effective_date, r.probation_days);
    if (!end) continue;
    const due = probationReminderDue(end, now, r.probation_reminded_at, r.probation_ended_notified_at);
    if (!due) continue;
    const name = r.user_id != null ? await userDisplayName(r.tenant_id, r.user_id) : (r.hire_name ?? "");
    const endStr = formatStaffTransferDateRu(end);
    if (due === "ending") {
      await notifyUsers(r.tenant_id, [r.created_by], "Испытательный срок заканчивается", `${name}: до ${endStr}`);
      await prisma.staffTransferRequest.updateMany({
        where: { id: r.id, tenant_id: r.tenant_id },
        data: { probation_reminded_at: now }
      });
      ending++;
    } else {
      await notifyUsers(r.tenant_id, [r.created_by], "Испытательный срок завершён", `${name}: ${endStr}`);
      await prisma.staffTransferRequest.updateMany({
        where: { id: r.id, tenant_id: r.tenant_id },
        data: { probation_ended_notified_at: now, probation_reminded_at: r.probation_reminded_at ?? now }
      });
      ended++;
    }
  }
  return { ending, ended };
}

/** Worker cron: kuchga kirish + sinov eslatmalari. */
export async function runStaffTransferDaily() {
  const { applyDueStaffTransfers } = await import("./staff-transfer.apply");
  const applied = await applyDueStaffTransfers();
  const probation = await sendProbationReminders();
  return { ...applied, probation };
}
