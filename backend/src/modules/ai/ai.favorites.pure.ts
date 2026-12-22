/**
 * Sevimli so‘rovlar — sof mantiq (Faza 3.2).
 *
 * Foydalanuvchi tez-tez beradigan savolini «yulduzcha» bilan saqlaydi va
 * bir bosishda qayta ishlatadi. Yozuv shaxsiy (`user_id`).
 */

export const FAVORITE_MAX = 30;
export const FAVORITE_QUESTION_MAX = 500;
export const FAVORITE_LABEL_MAX = 80;

export type FavoriteDto = {
  id: number;
  label: string;
  question: string;
  createdAt: string;
};

/** Savolni tekshirish: xato matni yoki `null`. */
export function validateFavorite(question: unknown): string | null {
  const text = typeof question === "string" ? question.trim() : "";
  if (!text) return "Savol bo‘sh";
  if (text.length > FAVORITE_QUESTION_MAX) return `Savol juda uzun (${FAVORITE_QUESTION_MAX} belgi)`;
  return null;
}

/** Yorliq: berilmasa savoldan qisqartiriladi. */
export function favoriteLabel(question: string, label?: string | null): string {
  const custom = String(label ?? "").trim();
  if (custom) return custom.slice(0, FAVORITE_LABEL_MAX);
  const clean = String(question ?? "").replace(/\s+/g, " ").trim();
  if (!clean) return "Sevimli so‘rov";
  return clean.length > 42 ? `${clean.slice(0, 42).trimEnd()}…` : clean;
}

export function mapFavorite(row: {
  id: number;
  label: string;
  question: string;
  created_at: Date;
}): FavoriteDto {
  return {
    id: row.id,
    label: row.label,
    question: row.question,
    createdAt: row.created_at.toISOString()
  };
}

/** Yangi qo‘shish mumkinmi (limit)? */
export function canAddFavorite(currentCount: number): string | null {
  return currentCount >= FAVORITE_MAX ? `Sevimli so‘rovlar chegarasi — ${FAVORITE_MAX} ta` : null;
}

/** Savol allaqachon saqlanganmi (takrorlarni oldini olish). */
export function isDuplicate(
  favorites: ReadonlyArray<{ question: string }>,
  question: string
): boolean {
  const norm = (value: string) => value.replace(/\s+/g, " ").trim().toLowerCase();
  const target = norm(question);
  return favorites.some((item) => norm(item.question) === target);
}
