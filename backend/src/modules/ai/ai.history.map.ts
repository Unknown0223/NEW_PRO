/**
 * AI Assistant — foydalanish tarixini sof (prisma’siz) shaklga keltirish.
 *
 * Bu fayl faqat mapping: audit qatorlari → UI elementlari. DB o‘qish
 * `ai.history.ts` da. Sof bo‘lgani uchun testlarda to‘g‘ridan-to‘g‘ri
 * chaqiriladi (`ai-assistant-extras.pure.test.ts`).
 */

export type AiHistoryAction = "ask" | "preview" | "confirm" | "export" | "denied" | "other";

export type AiHistoryItem = {
  id: number;
  action: AiHistoryAction;
  /** UI uchun o‘zbekcha yorliq. */
  label: string;
  status?: string;
  intent?: string;
  tools: string[];
  /** Savol matni (qisqartirilgan) — faqat `ask` uchun. */
  question?: string;
  rows?: number;
  voice: boolean;
  /** Kim ishlatgan — akkaunt. */
  actor: { id: number | null; login: string | null };
  createdAt: string;
};

const ACTION_LABELS: Record<string, string> = {
  "ai.ask": "Savol",
  "ai.preview": "Tasdiqlash so‘raldi",
  "ai.confirm": "Tasdiqlandi",
  "ai.export": "Eksport",
  "ai.denied": "Ruxsat yo‘q"
};

function str(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function num(value: unknown): number | undefined {
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
}

/** Audit yozuvlarini tarix elementlariga aylantiradi (pure). */
/** Audit qatorining kerakli qismi (prisma’siz — sof test uchun). */
export type AiHistoryRow = {
  id: number;
  action: string | null;
  payload: unknown;
  actor_user_id: number | null;
  actor_login: string | null;
  created_at: string;
};

export function mapAiHistoryRows(rows: ReadonlyArray<AiHistoryRow>): AiHistoryItem[] {
  return rows.map((row) => {
    const payload = (row.payload && typeof row.payload === "object" ? row.payload : {}) as Record<
      string,
      unknown
    >;
    const action = (row.action ?? "").replace(/^ai\./, "") as AiHistoryAction;
    const tools = Array.isArray(payload.tools)
      ? (payload.tools as unknown[]).map((item) => String(item)).slice(0, 8)
      : [];
    const question = str(payload.question);
    return {
      id: row.id,
      action: ACTION_LABELS[row.action ?? ""] ? action : "other",
      label: ACTION_LABELS[row.action ?? ""] ?? row.action ?? "Amal",
      status: str(payload.status),
      intent: str(payload.intent),
      tools,
      question: question
        ? question.length > 160
          ? `${question.slice(0, 157)}…`
          : question
        : undefined,
      rows: num(payload.rows),
      voice: payload.voice === true,
      actor: { id: row.actor_user_id, login: row.actor_login },
      createdAt: row.created_at
    };
  });
}
