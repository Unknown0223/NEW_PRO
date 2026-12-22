import { formatPaymentMoney } from "@/components/payments/client-payments/template-ui";
import type { PaymentDetailPayload, PaymentDetailRow } from "@/lib/payment-detail-types";
import {
  formatPaymentHistoryDateTime,
  workflowStatusLabel
} from "./payment-history-detail-utils";

export type PaymentHistoryVersion = {
  /** Ustun sarlavhasi / «Дата» qatori */
  date: string;
  client: string;
  clientId: number | null;
  agent: string;
  status: string;
  statusKey: string;
  id: string;
  sum: string;
  paidAt: string;
  createdAt: string;
  clientBalance: string;
  paymentMethod: string;
  transferChannel: string;
  incomeType: string;
  tradeDirection: string;
  cashDesk: string;
  expeditor: string;
  confirmation: string;
  createdBy: string;
  updatedBy: string;
  allocated: string;
  comment: string;
  linkedOrder: string;
};

/** Audit / history timeline voqeasi — har biri alohida ustun (kim o‘zgartirdi). */
export type PaymentHistoryAuditEvent = {
  action: string;
  actor_name: string;
  created_at: string;
  detail?: unknown;
};

export type BuildPaymentHistoryOptions = {
  events?: PaymentHistoryAuditEvent[];
};

function emptyVersion(): PaymentHistoryVersion {
  return {
    date: "",
    client: "",
    clientId: null,
    agent: "",
    status: "",
    statusKey: "",
    id: "",
    sum: "",
    paidAt: "",
    createdAt: "",
    clientBalance: "",
    paymentMethod: "",
    transferChannel: "",
    incomeType: "",
    tradeDirection: "",
    cashDesk: "",
    expeditor: "",
    confirmation: "",
    createdBy: "",
    updatedBy: "",
    allocated: "",
    comment: "",
    linkedOrder: ""
  };
}

function paymentKindLabel(kind: string | null | undefined): string {
  if (kind === "client_expense") return "Расход";
  return "Приход";
}

function transferLabel(p: PaymentDetailRow): string {
  if (!p.transfer_channel) return "";
  const ch = p.transfer_channel === "bank_verified" ? "Банк" : "Вручную";
  const src = p.transfer_source?.trim();
  return src ? `${ch} (${src})` : ch;
}

/** Faqat operator/yaratuvchi — agent «Агент» qatorida, bu yerga tushmaydi */
function creatorDisplayName(p: PaymentDetailRow): string {
  return p.created_by_name?.trim() || "";
}

function confirmerName(p: PaymentDetailRow): string {
  if (p.workflow_status === "rejected") {
    return p.deleted_by_name?.trim() || "";
  }
  if (p.workflow_status === "confirmed") {
    return creatorDisplayName(p);
  }
  return "";
}

function buildCreateVersion(
  data: PaymentDetailPayload,
  methodLabel: (code: string | null | undefined) => string,
  createStatusKey: string
): PaymentHistoryVersion {
  const p = data.payment;
  const v = emptyVersion();
  v.date = formatPaymentHistoryDateTime(p.created_at);
  v.client = p.client_name?.trim() || "";
  v.clientId = p.client_id ?? null;
  v.agent = p.agent_name?.trim() || "";
  v.statusKey = createStatusKey;
  v.status = workflowStatusLabel(createStatusKey);
  v.id = p.number?.trim() || String(p.id);
  v.sum = formatPaymentMoney(p.amount);
  v.paidAt = p.paid_at ? formatPaymentHistoryDateTime(p.paid_at) : "";
  v.createdAt = formatPaymentHistoryDateTime(p.created_at);
  v.clientBalance = formatPaymentMoney(p.client_balance);
  v.paymentMethod = methodLabel(p.payment_type);
  v.transferChannel = transferLabel(p);
  v.incomeType = paymentKindLabel(p.payment_kind);
  v.tradeDirection = p.trade_direction?.trim() || "";
  v.cashDesk = p.cash_desk_name?.trim() || "";
  v.expeditor = p.expeditor_name?.trim() || "";
  v.createdBy = creatorDisplayName(p);
  v.comment = p.note?.trim() || "";
  v.linkedOrder = p.order_number?.trim() || "";
  v.allocated = `${formatPaymentMoney(data.allocated_total)} / ${formatPaymentMoney(data.unallocated)}`;
  return v;
}

/** date/status + kim o‘zgartirdi — bir xil hodim ham har ustunda qoladi */
const PARTIAL_ALWAYS_KEEP = new Set<keyof PaymentHistoryVersion>([
  "date",
  "status",
  "statusKey",
  "updatedBy",
  "confirmation"
]);

function blankUnchangedFields(versions: PaymentHistoryVersion[]): PaymentHistoryVersion[] {
  if (versions.length < 2) return versions;
  const out = versions.map((v) => ({ ...v }));
  for (let i = 1; i < out.length; i++) {
    const prev = out[i - 1]!;
    const cur = out[i]!;
    for (const key of Object.keys(cur) as (keyof PaymentHistoryVersion)[]) {
      if (PARTIAL_ALWAYS_KEEP.has(key)) continue;
      if (key === "clientId") {
        if (cur.clientId === prev.clientId) cur.clientId = null;
        continue;
      }
      const a = String(cur[key] ?? "").trim();
      const b = String(prev[key] ?? "").trim();
      if (a && a === b) {
        (cur as Record<string, string | number | null>)[key] = "";
      }
    }
  }
  return out;
}

function applyPatchToVersion(
  col: PaymentHistoryVersion,
  patch: Record<string, unknown>,
  methodLabel: (code: string | null | undefined) => string
): void {
  if (patch.amount != null) col.sum = formatPaymentMoney(String(patch.amount));
  if (patch.note != null) col.comment = String(patch.note);
  if (patch.payment_type != null) col.paymentMethod = methodLabel(String(patch.payment_type));
  if (patch.paid_at != null) col.paidAt = formatPaymentHistoryDateTime(String(patch.paid_at));
  if (patch.trade_direction != null) col.tradeDirection = String(patch.trade_direction);
}

function columnsFromAuditEvents(
  events: PaymentHistoryAuditEvent[],
  methodLabel: (code: string | null | undefined) => string
): PaymentHistoryVersion[] {
  const actionable = events
    .filter((e) => {
      const a = e.action.toLowerCase();
      return (
        a === "payment.update" ||
        a === "payment.confirm_pending" ||
        a === "payment.reject_pending" ||
        a === "payment.void" ||
        a === "payment.restore" ||
        a.includes("payment.update")
      );
    })
    .slice()
    .sort((a, b) => a.created_at.localeCompare(b.created_at));

  const out: PaymentHistoryVersion[] = [];
  for (const ev of actionable) {
    const col = emptyVersion();
    col.date = formatPaymentHistoryDateTime(ev.created_at);
    col.updatedBy = ev.actor_name.trim();
    const action = ev.action.toLowerCase();
    if (action.includes("reject")) {
      col.statusKey = "rejected";
      col.status = workflowStatusLabel("rejected");
      col.confirmation = ev.actor_name.trim();
    } else if (action.includes("confirm")) {
      col.statusKey = "confirmed";
      col.status = workflowStatusLabel("confirmed");
      col.confirmation = ev.actor_name.trim();
    } else if (action.includes("void") || action.includes("delete")) {
      col.statusKey = "deleted";
      col.status = workflowStatusLabel("deleted");
    } else if (action.includes("restore")) {
      col.statusKey = "confirmed";
      col.status = workflowStatusLabel("confirmed");
    }
    const detail = ev.detail;
    if (detail && typeof detail === "object" && "patch" in detail) {
      const patch = (detail as { patch?: Record<string, unknown> }).patch;
      if (patch && typeof patch === "object") applyPatchToVersion(col, patch, methodLabel);
    }
    // Bo‘sh yangilanish ustunini ham saqlaymiz — kim o‘zgartirgani ko‘rinsin
    if (!col.statusKey && !col.comment && !col.sum && !col.paymentMethod && !col.paidAt) {
      col.statusKey = "confirmed";
      col.status = "Изменено";
    }
    out.push(col);
  }
  return out;
}

export function paymentHistoryAuditMeta(versions: PaymentHistoryVersion[]): {
  createdBy: string;
  updatedBy: string;
  lastChange: string;
} {
  const first = versions[0];
  let updatedBy = "";
  for (let i = versions.length - 1; i >= 0; i--) {
    const v = versions[i]!;
    const who = v.updatedBy?.trim() || v.confirmation?.trim() || "";
    if (who) {
      updatedBy = who;
      break;
    }
  }
  if (!updatedBy) updatedBy = first?.createdBy?.trim() || "";
  return {
    createdBy: first?.createdBy?.trim() || "",
    updatedBy,
    lastChange: versions[versions.length - 1]?.date?.trim() || first?.date?.trim() || ""
  };
}

/**
 * Milestone + audit voqealari: har o‘zgarish ustunida kim qilgani saqlanadi.
 */
export function buildPaymentHistoryVersions(
  data: PaymentDetailPayload,
  methodLabel: (code: string | null | undefined) => string,
  options?: BuildPaymentHistoryOptions
): PaymentHistoryVersion[] {
  const p = data.payment;
  const isVoided = Boolean(p.deleted_at);
  const wf = (p.workflow_status ?? "").trim();
  const events = options?.events ?? [];
  const eventColumns = columnsFromAuditEvents(events, methodLabel);
  const hasConfirmEvent = eventColumns.some((c) => c.statusKey === "confirmed");
  const hasRejectEvent = eventColumns.some((c) => c.statusKey === "rejected");
  const hasConfirmMilestone =
    !hasConfirmEvent && (wf === "confirmed" || (isVoided && Boolean(p.confirmed_at)));
  const hasRejectMilestone = !hasRejectEvent && !hasConfirmMilestone && wf === "rejected";
  const hadLifecycle =
    hasConfirmMilestone ||
    hasRejectMilestone ||
    isVoided ||
    wf === "pending_confirmation" ||
    eventColumns.length > 0;

  const createStatusKey = hadLifecycle ? "pending_confirmation" : wf || "confirmed";

  const createCol = buildCreateVersion(data, methodLabel, createStatusKey);
  const later: PaymentHistoryVersion[] = [];

  if (hasConfirmMilestone) {
    const at = p.confirmed_at ?? p.created_at;
    const col = emptyVersion();
    col.date = formatPaymentHistoryDateTime(at);
    col.statusKey = "confirmed";
    col.status = workflowStatusLabel("confirmed");
    const who = confirmerName({ ...p, workflow_status: "confirmed" });
    col.confirmation = who;
    col.updatedBy = who;
    later.push(col);
  } else if (hasRejectMilestone) {
    const at = p.confirmed_at ?? p.deleted_at ?? p.created_at;
    const col = emptyVersion();
    col.date = formatPaymentHistoryDateTime(at);
    col.statusKey = "rejected";
    col.status = workflowStatusLabel("rejected");
    col.confirmation = p.deleted_by_name?.trim() || "";
    col.updatedBy = p.deleted_by_name?.trim() || "";
    col.comment = p.delete_reason_ref?.trim() || "";
    later.push(col);
  }

  later.push(...eventColumns);

  if (isVoided && p.deleted_at && !eventColumns.some((c) => c.statusKey === "deleted")) {
    const col = emptyVersion();
    col.date = formatPaymentHistoryDateTime(p.deleted_at);
    col.statusKey = "deleted";
    col.status = workflowStatusLabel("deleted");
    col.updatedBy = p.deleted_by_name?.trim() || "";
    col.comment = p.delete_reason_ref?.trim() || "";
    later.push(col);
  }

  // Create birinchi; qolganlari sana bo‘yicha (bir xil sana — status key tartibi)
  later.sort((a, b) => {
    const byDate = a.date.localeCompare(b.date);
    if (byDate !== 0) return byDate;
    const rank = (k: string) =>
      k === "pending_confirmation" ? 0 : k === "confirmed" || k === "rejected" ? 1 : k === "deleted" ? 3 : 2;
    return rank(a.statusKey) - rank(b.statusKey);
  });

  return blankUnchangedFields([createCol, ...later]);
}
