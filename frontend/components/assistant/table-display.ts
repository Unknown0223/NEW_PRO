const RAW_KEY = /^[a-z][a-z0-9]*(?:[._][a-z0-9]+)+$/;

export function isRawTableKey(value: string): boolean {
  const text = value.trim();
  if (!text) return false;
  if (RAW_KEY.test(text)) return true;
  return /^[a-z]+(?:_[a-z0-9]+)+$/.test(text);
}

export function displayTableColumn(column: string): string {
  return isRawTableKey(column) ? "Показатель" : column;
}

export function emptyTableMessage(title: string): string {
  const name = title.trim() || "Таблица";
  return `«${name}»: записи не найдены.`;
}

export function displayDeniedReason(reason: string): string {
  if (/tool topilmadi|команда не найдена/i.test(reason)) return "Команда не найдена";
  const cleaned = reason.replace(/\b[a-z]+(?:[._][a-z0-9]+)+\b/g, "").replace(/\s{2,}/g, " ").trim();
  return cleaned || "Доступ ограничен";
}
