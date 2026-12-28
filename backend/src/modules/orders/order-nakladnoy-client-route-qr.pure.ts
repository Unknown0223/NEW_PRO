/** Yandex Maps marshrut URL — QR ichiga shu havola yoziladi. */
export function yandexClientRouteUrl(
  lat: number | null | undefined,
  lng: number | null | undefined
): string | null {
  if (lat == null || lng == null) return null;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return `https://yandex.ru/maps/?rtext=~${lat},${lng}&rtt=auto`;
}
