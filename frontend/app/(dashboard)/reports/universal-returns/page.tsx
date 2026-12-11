import { redirect } from "next/navigation";

/**
 * Sibling of shelf-returns — same line grain / dataset (wave 4).
 * Ruling: redirect per program design; RBAC is `reports.vozvrat_s_polki` on target.
 * Legacy `reports.universalnyy_vozvrat` is not used on the VP workspace.
 */
export default function ReportUniversalReturnsPage() {
  redirect("/reports/shelf-returns");
}