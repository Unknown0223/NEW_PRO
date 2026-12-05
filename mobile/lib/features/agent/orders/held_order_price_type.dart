/// Held buyurtma `price_type` ni serverga yuborishdan oldin tozalash.
///
/// SQLite/`fromMap` fallback `default` — product_prices da bunday kalit yo‘q → NoPrice.
String normalizeHeldOrderPriceType(
  String? raw, {
  String fallback = 'retail',
}) {
  final t = (raw ?? '').trim();
  if (t.isEmpty) return fallback;
  if (t.toLowerCase() == 'default') return fallback;
  return t;
}
