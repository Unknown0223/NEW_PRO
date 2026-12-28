/** Приход (yoki eski type 3/9) va musbat summa — saqlanadigan to‘lov id. */
export function salesDocCashPaymentId(header: string[], row: string[]): string | null {
  const h = header.map((x) => x.toLowerCase());
  const at = (name: string, fallback: number) => {
    const i = h.indexOf(name);
    return i >= 0 ? i : fallback;
  };
  const id = String(row[at("client_trans_id", 1)] ?? "").trim();
  if (!id || id === "client_trans_id" || id === "prefix") return null;
  const type = String(row[at("type", 12)] ?? "").trim();
  const trans = String(row[at("trans_type", 4)] ?? "").trim();
  const sum = Number(String(row[at("summa", 3)] ?? "").replace(",", "."));
  const isPay = type === "Приход" || type === "3" || type === "9" || trans === "3" || trans === "9";
  if (!isPay || !(sum > 0)) return null;
  return id;
}
