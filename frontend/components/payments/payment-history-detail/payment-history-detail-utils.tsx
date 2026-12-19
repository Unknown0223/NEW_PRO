import { formatAppDateTimeFull } from "@/lib/app-timezone";
import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

export type StatusBadgeTone = "pending" | "approved" | "rejected" | "cancelled" | "completed";

export function formatPaymentHistoryDateTime(iso: string | null | undefined): string {
  return formatAppDateTimeFull(iso, "");
}

export function workflowStatusLabel(status: string | null | undefined): string {
  switch (status) {
    case "pending_confirmation":
      return "Ожидание подтверждения";
    case "confirmed":
      return "Подтверждена";
    case "rejected":
      return "Отклонена";
    case "deleted":
      return "Отменена";
    default:
      return status?.trim() || "—";
  }
}

export function workflowStatusTone(status: string | null | undefined): StatusBadgeTone {
  switch (status) {
    case "pending_confirmation":
      return "pending";
    case "confirmed":
      return "approved";
    case "rejected":
      return "rejected";
    case "deleted":
      return "cancelled";
    default:
      return "completed";
  }
}

export function PaymentHistoryStatusBadge({
  children,
  tone
}: {
  children: ReactNode;
  tone: StatusBadgeTone;
}) {
  const tones: Record<StatusBadgeTone, string> = {
    pending: "bg-cyan-100 text-cyan-600",
    approved: "bg-yellow-100 text-yellow-600",
    rejected: "bg-red-100 text-red-600",
    cancelled: "bg-gray-200 text-gray-600",
    completed: "bg-blue-100 text-blue-600"
  };
  return (
    <span
      className={cn(
        "inline-block rounded-md px-3 py-1.5 text-[14px] leading-none font-medium whitespace-nowrap",
        tones[tone]
      )}
    >
      {children}
    </span>
  );
}
