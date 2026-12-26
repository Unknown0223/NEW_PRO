import 'package:flutter_test/flutter_test.dart';
import 'package:salesdoc_mobile/features/agent/orders/orders_page_date.dart';

void main() {
  test('page open date is work-region today', () {
    expect(ordersHistoryDateOnPageOpen(DateTime(2026, 12, 12, 17, 15)), '2026-12-12');
  });
}
