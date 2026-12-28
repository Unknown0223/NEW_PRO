import { prisma } from "../../config/database";
import { salaryRoleForMonth } from "./staff-transfer-payroll.pure";

/** Oylik hisobi uchun oy roli. Jadval yo'q bo'lsa joriy rol qoladi. */
export async function payrollRoleForSalaryMonth(
  tenantId: number,
  userId: number,
  currentRole: string,
  year: number,
  month: number
): Promise<string> {
  try {
    const history = await prisma.staffRoleHistory.findMany({
      where: { tenant_id: tenantId, user_id: userId },
      select: { from_role: true, to_role: true, effective_date: true },
      orderBy: { effective_date: "desc" },
      take: 50
    });
    return salaryRoleForMonth(currentRole, history, year, month);
  } catch {
    return currentRole;
  }
}
