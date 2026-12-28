import { prisma } from "../../config/database";
import { buildManagerChain } from "./staff-hierarchy.pure";
import type { ChainStep } from "./staff-transfer-approval.pure";
import type { StaffTransferSettings } from "./staff-transfer-settings.pure";
import { chainIncludesApprover, withDirectorApproverFallback } from "./staff-transfer-chain.pure";

/**
 * Tasdiq zanjiri: xodimning yuqori rahbarlari (pastdan yuqoriga), faqat sozlamadagi
 * tasdiqlovchi rollar yoki odamlar. HR hech qachon zanjirda emas (9-savol).
 */
export async function buildApprovalChain(
  tenantId: number,
  userId: number,
  settings: StaffTransferSettings
): Promise<ChainStep[]> {
  const users = await prisma.user.findMany({
    where: { tenant_id: tenantId },
    select: { id: true, role: true, manager_user_id: true, supervisor_user_id: true, is_active: true }
  });
  const byId = new Map(users.map((u) => [u.id, u]));
  const chain: ChainStep[] = [];
  for (const id of buildManagerChain(userId, users)) {
    const u = byId.get(id);
    if (!u) continue;
    if (chainIncludesApprover(u, settings)) {
      chain.push({ step: chain.length + 1, user_id: u.id });
    }
  }
  const subject = byId.get(userId);
  return subject ? withDirectorApproverFallback(chain, subject, settings) : chain;
}

/** Ishga qabul: taklif qilingan rahbar (agar tasdiqlovchi) va uning yuqorisi. */
export async function buildHireApprovalChain(
  tenantId: number,
  managerId: number,
  settings: StaffTransferSettings
): Promise<ChainStep[]> {
  const users = await prisma.user.findMany({
    where: { tenant_id: tenantId },
    select: { id: true, role: true, manager_user_id: true, supervisor_user_id: true, is_active: true }
  });
  const byId = new Map(users.map((u) => [u.id, u]));
  const chain: ChainStep[] = [];
  const manager = byId.get(managerId);
  if (manager && chainIncludesApprover(manager, settings)) {
    chain.push({ step: 1, user_id: manager.id });
  }
  for (const id of buildManagerChain(managerId, users)) {
    const u = byId.get(id);
    if (!u) continue;
    if (chainIncludesApprover(u, settings)) {
      chain.push({ step: chain.length + 1, user_id: u.id });
    }
  }
  return chain;
}

export function parseChain(raw: unknown): ChainStep[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((x): x is ChainStep => !!x && typeof x === "object" && Number.isInteger((x as ChainStep).user_id))
    .map((x, i) => ({ step: Number.isInteger(x.step) ? x.step : i + 1, user_id: x.user_id }));
}
