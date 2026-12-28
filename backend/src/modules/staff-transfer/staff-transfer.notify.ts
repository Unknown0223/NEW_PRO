import { prisma } from "../../config/database";
import { createNotification } from "../notifications/notifications.service";

const LINK = "/staff-transfers";

/** Bildirishnoma xatosi asosiy amalni buzmaydi (commit dan keyin chaqiriladi). */
export async function notifyUsers(
  tenantId: number,
  userIds: number[],
  title: string,
  body: string
): Promise<void> {
  for (const user_id of [...new Set(userIds)]) {
    try {
      await createNotification({ tenant_id: tenantId, user_id, title, body, link_href: LINK });
    } catch {
      /* bildirishnoma ixtiyoriy */
    }
  }
}

export async function userDisplayName(tenantId: number, userId: number): Promise<string> {
  const u = await prisma.user.findFirst({
    where: { id: userId, tenant_id: tenantId },
    select: { name: true, first_name: true, last_name: true }
  });
  if (!u) return "";
  return [u.last_name, u.first_name].filter(Boolean).join(" ").trim() || u.name;
}
