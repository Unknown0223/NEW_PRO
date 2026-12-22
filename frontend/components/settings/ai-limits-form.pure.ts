/**
 * AI yordamchi — kunlik chegaralar formasi (sof mantiq, testlanadi).
 *
 * Server `GET /api/:slug/ai/settings` → `limits` bloki:
 * `{ overrides, defaults, effective, min, max, resetAt }`.
 * Foydalanuvchi kiritgan qiymatlar bazaviy chegara sifatida saqlanadi;
 * rol koeffitsiyenti (`agent` 0.5×, `manager` 2×, `admin` 30×) serverda
 * qo‘llanadi.
 */

export type AiLimitsPolicy = { ask: number; write: number; voice: number; export: number };

export type AiLimitsBlock = {
  overrides: Partial<AiLimitsPolicy>;
  hasOverrides: boolean;
  defaults: AiLimitsPolicy;
  /** Rol kesimida yakuniy sonlar (admin / manager / operator / agent). */
  effective: Record<string, AiLimitsPolicy>;
  min: number;
  max: number;
  resetAt: string;
};

export type AiLimitKind = keyof AiLimitsPolicy;

export const LIMIT_ROWS: ReadonlyArray<{
  kind: AiLimitKind;
  label: string;
  hint: string;
}> = [
  { kind: "ask", label: "Savollar", hint: "matnli savol (kuniga)" },
  { kind: "write", label: "Tasdiqlangan amallar", hint: "preview → tasdiqlash" },
  { kind: "voice", label: "Ovozli buyruqlar", hint: "mikrofon orqali" },
  { kind: "export", label: "Eksportlar", hint: "xlsx / csv yuklab olish" }
];

/** Serverdagi `overrides` → input qiymatlari (`""` = standart). */
export function draftFromLimits(
  block: AiLimitsBlock | null | undefined
): Record<AiLimitKind, string> {
  const overrides = block?.overrides ?? {};
  return {
    ask: overrides.ask != null ? String(overrides.ask) : "",
    write: overrides.write != null ? String(overrides.write) : "",
    voice: overrides.voice != null ? String(overrides.voice) : "",
    export: overrides.export != null ? String(overrides.export) : ""
  };
}

/**
 * Input qiymatlari → `limits` payload.
 * Bo‘sh maydon tashlab yuboriladi; hammasi bo‘sh bo‘lsa `null` (standart).
 */
export function limitsFromDraft(
  draft: Record<AiLimitKind, string>,
  block: AiLimitsBlock | null | undefined
): Partial<AiLimitsPolicy> | null {
  const min = block?.min ?? 5;
  const max = block?.max ?? 100_000;
  const out: Partial<AiLimitsPolicy> = {};
  for (const { kind } of LIMIT_ROWS) {
    const raw = (draft[kind] ?? "").trim();
    if (!raw) continue;
    const value = Number(raw);
    if (!Number.isFinite(value)) continue;
    out[kind] = Math.min(max, Math.max(min, Math.floor(value)));
  }
  return Object.keys(out).length > 0 ? out : null;
}

/** Kiritilgan qiymatning xatosi (yoki `null` — hammasi joyida). */
export function limitError(raw: string, block: AiLimitsBlock | null | undefined): string | null {
  const text = (raw ?? "").trim();
  if (!text) return null;
  const min = block?.min ?? 5;
  const max = block?.max ?? 100_000;
  const value = Number(text);
  if (!Number.isFinite(value)) return "Faqat raqam";
  if (value < min) return `Kamida ${min}`;
  if (value > max) return `Ko‘pi bilan ${max}`;
  return null;
}

/** Joriy qiymat o‘zgarmaganmi (saqlash tugmasini faollashtirish uchun). */
export function limitsDirty(
  draft: Record<AiLimitKind, string>,
  block: AiLimitsBlock | null | undefined
): boolean {
  const base = draftFromLimits(block);
  return LIMIT_ROWS.some(({ kind }) => draft[kind] !== base[kind]);
}
