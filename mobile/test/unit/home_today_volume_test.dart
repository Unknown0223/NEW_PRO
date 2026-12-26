import 'package:flutter_test/flutter_test.dart';
import 'package:salesdoc_mobile/core/api/mobile_api.dart';
import 'package:salesdoc_mobile/features/agent/home/home_orders_sum.dart';

void main() {
  test('today volume is the sum of order quantities, not catalog size', () {
    final rows = [
      const AgentOrderHistoryRow(
        id: 1,
        status: 'new',
        clientName: 'Dorixona 24/7',
        qty: 3,
      ),
      const AgentOrderHistoryRow(
        id: 2,
        status: 'new',
        clientName: 'Dorixona 24/7',
        qty: 2,
      ),
    ];

    expect(homeTodayProductVolume(rows), 5);
    expect(homeTodayProductVolumeLabel(rows), '5');
  });

  test('missing today orders stay unloaded instead of showing catalog size',
      () {
    expect(homeTodayProductVolume(null), isNull);
    expect(homeTodayProductVolumeLabel(null), '—');
  });

  test('no orders today is zero volume', () {
    expect(homeTodayProductVolume(const []), 0);
    expect(homeTodayProductVolumeLabel(const []), '0');
  });
}
