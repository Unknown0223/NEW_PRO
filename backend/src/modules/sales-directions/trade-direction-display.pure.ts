/** UI / API yorliq: inson o‘qiydigan **nom** (kod emas). */
export function tradeDirectionDisplayFromRef(
  ref: { code: string | null; name: string } | null | undefined,
  legacy: string | null
): string | null {
  if (ref) {
    const v = (ref.name?.trim() || ref.code?.trim() || "").trim();
    if (v) return v;
  }
  return legacy?.trim() || null;
}
