/// Held buyurtma `price_type` ni serverga yuborishdan oldin tozalash.
///
/// SQLite/`fromMap` fallback `default` — product_prices da bunday kalit yo‘q.
/// Placeholder yuborilmasin: backend `resolveEffectiveOrderPriceType` katalogdagi
/// birinchi sale turini (aksitda `1` = Naxt) tanlaydi. `retail` ga almashtirish
/// aksitda NoPrice → 30s retry loop.
String? normalizeHeldOrderPriceType(String? raw) {
  final t = (raw ?? '').trim();
  if (t.isEmpty) return null;
  if (t.toLowerCase() == 'default') return null;
  return t;
}
