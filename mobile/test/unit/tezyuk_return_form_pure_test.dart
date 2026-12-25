import 'package:flutter_test/flutter_test.dart';
import 'package:salesdoc_mobile/features/expeditor/returns/tezyuk_return_form.pure.dart';

void main() {
  final items = [
    {
      'product_id': 1,
      'name': 'Cola',
      'is_bonus': false,
      'max_qty': 10,
      'price': 1000,
      'category_name': 'Ichimliklar',
    },
    {
      'product_id': 1,
      'name': 'Cola',
      'is_bonus': true,
      'max_qty': 2,
      'price': 1000,
      'category_name': 'Ichimliklar',
    },
    {
      'product_id': 2,
      'name': 'Sut',
      'is_bonus': false,
      'max_qty': 4,
      'price': 2000,
      'category_name': 'Sut',
    },
  ];

  test('splitReturnCatalog separates sale and bonus rows', () {
    final cat = splitReturnCatalog(items);
    expect(cat.sale.length, 2);
    expect(cat.bonus.single['product_id'], 1);
    expect(cat.sale.first['max_qty'], 10);
  });

  test('qtyFromMoney never exceeds max and uses unit price', () {
    expect(qtyFromMoney(2500, 1000, 10), 2);
    expect(qtyFromMoney(99999, 1000, 10), 10);
    expect(qtyFromMoney(0, 1000, 10), 0);
  });

  test('fullReturnKeepsHundredPercent moves leftover into cash', () {
    final split = fullReturnSplit(maxQty: 10, qty: 7, price: 1000);
    expect(split.qty, 7);
    expect(split.cash, 3000);
  });

  test('buildTezyukReturnLines sends paid bonus cash and peresort target', () {
    final lines = buildTezyukReturnLines(
      saleQty: {1: 3, 2: 0},
      bonusQty: {1: 1},
      bonusCash: {1: 500},
      peresort: {1: 9},
    );
    expect(lines.length, 1);
    expect(lines.single['product_id'], 1);
    expect(lines.single['paid_qty'], 3);
    expect(lines.single['bonus_qty'], 1);
    expect(lines.single['bonus_cash'], 500);
    expect(lines.single['bonus_target_product_id'], 9);
  });

  test('orderDiscountPct uses real discount_sum and paid value', () {
    expect(orderDiscountPct(discountSum: 500, paidValue: 9500), 5);
    expect(orderDiscountPct(discountSum: 0, paidValue: 9500), 0);
  });

  test('groupReturnItemsByCategory keeps first-seen order and empty fallback',
      () {
    final groups = groupReturnItemsByCategory(
      [
        {'product_id': 1, 'category_name': 'GIGA'},
        {'product_id': 2, 'category_name': 'TURSIK'},
        {'product_id': 3, 'category_name': 'GIGA'},
        {'product_id': 4, 'category_name': '  '},
      ],
      emptyLabel: 'Без категории',
    );
    expect(groups.map((g) => g.name).toList(),
        ['GIGA', 'TURSIK', 'Без категории']);
    expect(groups[0].items.map((p) => p['product_id']).toList(), [1, 3]);
    expect(groups[1].items.single['product_id'], 2);
    expect(groups[2].items.single['product_id'], 4);
  });

  test('returnReviewRows keeps zero bonus lines when asked', () {
    final rows = returnReviewRows(
      products: [
        {'product_id': 1, 'name': 'Cola', 'price': 1000},
      ],
      qty: {1: 0},
      cash: {1: 0},
      peresortName: const {},
      includeZero: true,
    );
    expect(rows, hasLength(1));
    expect(rows.single['name'], 'Cola');
    expect(rows.single['qty'], 0);
  });
}
