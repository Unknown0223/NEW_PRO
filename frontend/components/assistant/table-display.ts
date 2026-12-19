const RAW_KEY = /^[a-z][a-z0-9]*(?:[._][a-z0-9]+)+$/;

export function isRawTableKey(value: string): boolean {
  const text = value.trim();
  if (!text) return false;
  if (RAW_KEY.test(text)) return true;
  return /^[a-z]+(?:_[a-z0-9]+)+$/.test(text);
}

export function displayTableColumn(column: string): string {
  return isRawTableKey(column) ? "Ko‘rsatkich" : column;
}

export function emptyTableMessage(title: string): string {
  const name = title.trim() || "Jadval";
  return `«${name}» bo‘yicha yozuv topilmadi.`;
}

export function displayDeniedReason(reason: string): string {
  if (/tool topilmadi/i.test(reason)) return "Buyruq topilmadi";
  const cleaned = reason.replace(/\b[a-z]+(?:[._][a-z0-9]+)+\b/g, "").replace(/\s{2,}/g, " ").trim();
  return cleaned || "Ruxsat cheklangan";
}
