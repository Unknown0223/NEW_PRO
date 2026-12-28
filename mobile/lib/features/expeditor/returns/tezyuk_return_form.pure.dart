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

class FullReturnStartFill {
  final double qty;
  final double cash;
  final bool sumMode;
  const FullReturnStartFill({
    required this.qty,
    required this.cash,
    required this.sumMode,
  });
}

/// To'liq vozvrat: mahsulot summasi maksimumda, dona 0.
FullReturnStartFill fullReturnStartFill({
  required double maxQty,
  required double price,
}) {
  final cash = price > 0 ? maxQty * price : 0.0;
  return FullReturnStartFill(qty: 0, cash: cash < 0 ? 0 : cash, sumMode: true);
}

void applyFullReturnStartFill({
  required List<Map<String, dynamic>> rows,
  required Map<int, double> qty,
  required Map<int, double> cash,
  required Map<int, bool> sumMode,
}) {
  for (final p in rows) {
    final id = p['product_id'] as int;
    final fill = fullReturnStartFill(
      maxQty: (p['max_qty'] as num?)?.toDouble() ?? 0,
      price: (p['price'] as num?)?.toDouble() ?? 0,
    );
    qty[id] = fill.qty;
    cash[id] = fill.cash;
    sumMode[id] = fill.sumMode;
  }
}

/// Summa kiritilsa asosiy dona kamayadi, jami 100% qoladi.
FullReturnSplit fullReturnFromCash({
  required double maxQty,
  required double cash,
  required double price,
}) {
  if (price <= 0 || maxQty <= 0) {
    return const FullReturnSplit(qty: 0, cash: 0);
  }
  final maxTotal = maxQty * price;
  final n = cash < 0 ? 0.0 : (cash > maxTotal ? maxTotal : cash);
  final newQty =
      ((maxTotal - n) / price).floorToDouble().clamp(0, maxQty).toDouble();
  final exact = (maxTotal - newQty * price).clamp(0, maxTotal).toDouble();
  return FullReturnSplit(qty: newQty, cash: exact);
}

/// Qisman vozvratda summa kiritilsa asosiy dona kamayadi.
FullReturnSplit partialReturnFromCash({
  required double qty,
  required double cash,
  required double newCash,
  required double maxQty,
  required double price,
}) {
  if (price <= 0 || maxQty <= 0) {
    return FullReturnSplit(qty: qty < 0 ? 0 : qty, cash: 0);
  }
  final maxTotal = maxQty * price;
  final n = newCash < 0 ? 0.0 : (newCash > maxTotal ? maxTotal : newCash);
  var q = qty < 0 ? 0.0 : qty;
  if (n > cash) {
    q = (q - (n - cash) / price).clamp(0, maxQty).toDouble();
  } else if (n < cash) {
    q = (q + (cash - n) / price).clamp(0, maxQty).toDouble();
  }
  if (q + n / price > maxQty) {
    q = (maxQty - n / price).clamp(0, maxQty).toDouble();
  }
  return FullReturnSplit(qty: q, cash: n);
}

/// Peresort tanlanganda bo'sh qator to'liq belgilanadi.
FullReturnStartFill peresortReturnFill({
  required double qty,
  required double cash,
  required double maxQty,
  required double price,
  required bool sumMode,
  required bool full,
}) {
  if (qty > 0 || cash > 0) {
    return FullReturnStartFill(
      qty: qty,
      cash: cash,
      sumMode: full || sumMode,
    );
  }
  if (full || sumMode) {
    return fullReturnStartFill(maxQty: maxQty, price: price);
  }
  return FullReturnStartFill(qty: maxQty, cash: 0, sumMode: false);
}

/// To'liq vozvratdagi bonus summasi omborga dona bo'lib qaytadi.
double fullReturnSubmitBonusQty(double maxQty) => maxQty;

/// Savdo summasi butun donaga aylanadi; to'liq vozvratda max saqlanadi.
double saleSubmitPaidQty({
  required double qty,
  required double cash,
  required double price,
  required double maxQty,
  required bool full,
}) {
  final extra = qtyFromMoney(cash, price, maxQty);
  final paid = (qty + extra).clamp(0, maxQty).toDouble();
  if (full) return maxQty;
  return paid;
}

double returnLineQty(double qty, double cash, double price) {
  if (price <= 0) return qty;
  return qty + cash / price;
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
