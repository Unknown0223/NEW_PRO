/** Oylik qatori unique: xodim + oy + segment (0 — asosiy qator). */
export function payrollRecordUnique(
  tenantId: number,
  userId: number,
  year: number,
  month: number,
  segment = 0
) {
  return {
    tenant_id_user_id_year_month_segment: {
      tenant_id: tenantId,
      user_id: userId,
      year,
      month,
      segment
    }
  };
}
