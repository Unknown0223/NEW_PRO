import { redirect } from "next/navigation";

/**
 * Sibling of universal-visits — same VP grain (wave 6).
 * Drill-down FlatReport UI → redirect to VP (SalesDoc /pivot/planVisit).
 */
export default function ReportVisitsRedirectPage() {
  redirect("/reports/universal-visits");
}