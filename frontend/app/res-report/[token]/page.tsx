import type { Metadata } from "next";
import { ResReportPublicView } from "@/components/payroll/res-report/res-report-public-view";

export const metadata: Metadata = {
  title: "Отчёт РЕС — Sales Arena",
  description: "Интерактивный просмотр и выгрузка отчёта РЕС",
  robots: { index: false, follow: false, nocache: true }
};

export default async function PublicResReportPage({
  params,
  searchParams
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ download?: string }>;
}) {
  const { token } = await params;
  const sp = await searchParams;
  return <ResReportPublicView token={token} autoDownload={sp.download === "1"} />;
}
