/// Stitch qaytarish formasi — UI dan mustaqil hisob.
library;

class ReturnCatalog {
  final List<Map<String, dynamic>> sale;
  final List<Map<String, dynamic>> bonus;
  const ReturnCatalog({required this.sale, required this.bonus});
}

class FullReturnSplit {
  final double qty;
  final double cash;
  const FullReturnSplit({required this.qty, required this.cash});
}

ReturnCatalog splitReturnCatalog(List<Map<String, dynamic>> items) {
  final sale = <Map<String, dynamic>>[];
  final bonus = <Map<String, dynamic>>[];
  for (final it in items) {
    final row = Map<String, dynamic>.from(it);
    if (it['is_bonus'] == true) {
      bonus.add(row);
    } else {
      sale.add(row);
    }
  }
  return ReturnCatalog(sale: sale, bonus: bonus);
}

double qtyFromMoney(double money, double price, double maxQty) {
  if (price <= 0 || money <= 0 || maxQty <= 0) return 0;
  final raw = (money / price).floorToDouble();
  if (raw > maxQty) return maxQty;
  return raw;
}

FullReturnSplit fullReturnSplit({
  required double maxQty,
  required double qty,
  required double price,
}) {
  final q = qty < 0 ? 0.0 : (qty > maxQty ? maxQty : qty);
  final cash = price > 0 ? (maxQty - q) * price : 0.0;
  return FullReturnSplit(qty: q, cash: cash < 0 ? 0 : cash);
}

int orderDiscountPct({required double discountSum, required double paidValue}) {
  if (discountSum <= 0) return 0;
  final base = paidValue + discountSum;
  if (base <= 0) return 0;
  return ((discountSum / base) * 100).round();
}

List<Map<String, dynamic>> buildTezyukReturnLines({
  required Map<int, double> saleQty,
  required Map<int, double> bonusQty,
  required Map<int, double> bonusCash,
  required Map<int, int> peresort,
}) {
  final ids = <int>{...saleQty.keys, ...bonusQty.keys, ...bonusCash.keys};
  final out = <Map<String, dynamic>>[];
  for (final id in ids) {
    final paid = saleQty[id] ?? 0;
    final bonus = bonusQty[id] ?? 0;
    final cash = bonusCash[id] ?? 0;
    if (paid <= 0 && bonus <= 0 && cash <= 0) continue;
    out.add({
      'product_id': id,
      'paid_qty': paid,
      'bonus_qty': bonus,
      if (cash > 0) 'bonus_cash': cash,
      if ((peresort[id] ?? 0) > 0) 'bonus_target_product_id': peresort[id],
    });
  }
  return out;
}

String returnQtyText(double v) =>
    v == v.roundToDouble() ? '${v.toInt()}' : v.toStringAsFixed(2);

class ReturnCategoryGroup {
  final String name;
  final List<Map<String, dynamic>> items;
  const ReturnCategoryGroup({required this.name, required this.items});
}

/// Kategoriya nomi bo'yicha guruh: birinchi ko'ringan tartib saqlanadi.
List<ReturnCategoryGroup> groupReturnItemsByCategory(
  List<Map<String, dynamic>> items, {
  required String emptyLabel,
}) {
  final groups = <String, List<Map<String, dynamic>>>{};
  for (final p in items) {
    final raw = (p['category_name']?.toString() ?? '').trim();
    groups.putIfAbsent(raw.isEmpty ? emptyLabel : raw, () => []).add(p);
  }
  return [
    for (final e in groups.entries)
      ReturnCategoryGroup(name: e.key, items: e.value),
  ];
}

Map<String, dynamic>? findReturnProduct(
  List<Map<String, dynamic>> rows,
  int id,
) {
  for (final p in rows) {
    if (p['product_id'] == id) return p;
  }
  return null;
}

List<Map<String, dynamic>> returnReviewRows({
  required List<Map<String, dynamic>> products,
  required Map<int, double> qty,
  required Map<int, double> cash,
  required Map<int, String> peresortName,
  bool includeZero = false,
}) {
  return [
    for (final p in products)
      if (includeZero ||
          (qty[p['product_id'] as int] ?? 0) > 0 ||
          (cash[p['product_id'] as int] ?? 0) > 0)
        {
          'name': p['name'],
          'qty': qty[p['product_id'] as int] ?? 0,
          'sum': (qty[p['product_id'] as int] ?? 0) *
              ((p['price'] as num?)?.toDouble() ?? 0),
          'cash': cash[p['product_id'] as int] ?? 0,
          'product_id': p['product_id'],
          'peresort': peresortName[p['product_id'] as int],
        },
  ];
}
