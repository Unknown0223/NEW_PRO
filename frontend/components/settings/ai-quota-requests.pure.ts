/**
 * Chegara so‘rovlari — sof yorliqlar (backend bilan bir xil matn).
 */

export type QuotaRequestKind = "ask" | "write" | "voice" | "export";

export const KIND_LABELS: Record<QuotaRequestKind, string> = {
  ask: "Savollar",
  write: "Tasdiqlangan amallar",
  voice: "Ovozli buyruqlar",
  export: "Eksportlar"
};

export function statusLabel(status: "pending" | "approved" | "rejected" | string): string {
  if (status === "approved") return "Tasdiqlandi";
  if (status === "rejected") return "Rad etildi";
  return "Kutilmoqda";
}

/** So‘rov qisqacha matni: «aziz: Savollar 300 → 600». */
export function requestLine(input: {
  login?: string | null;
  kind: QuotaRequestKind;
  currentLimit: number;
  requestedLimit: number;
  status: string;
}): string {
  const who = input.login ?? "xodim";
  return `${who}: ${KIND_LABELS[input.kind]} ${input.currentLimit} → ${input.requestedLimit} (${statusLabel(
    input.status
  ).toLowerCase()})`;
}

/** Kutilayotgan so‘rovlar soni (badge). */
export function pendingCount(items: ReadonlyArray<{ status: string }>): number {
  return items.filter((item) => item.status === "pending").length;
}
