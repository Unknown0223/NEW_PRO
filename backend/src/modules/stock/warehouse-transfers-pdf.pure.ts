/** Ko‘chirish PDF aktyori: ism bor bo‘lsa faqat ism. Login ism yo‘qida. */
export function transferPdfActorLabel(
  name: string | null | undefined,
  login: string | null | undefined,
  id: number | null | undefined
): string {
  const n = (name ?? "").trim();
  if (n) return n;
  const l = (login ?? "").trim();
  if (l) return l;
  if (id != null) return `#${id}`;
  return "—";
}
