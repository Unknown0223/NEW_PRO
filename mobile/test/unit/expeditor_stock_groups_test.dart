import 'package:flutter_test/flutter_test.dart';
import 'package:salesdoc_mobile/features/expeditor/deliveries/expeditor_stock_groups.pure.dart';

void main() {
  test('groupStockByCategory sums remaining and volume', () {
    final groups = groupStockByCategory([
      {
        'name': 'Coca-Cola 1.5L',
        'category': 'Ichimliklar',
        'remaining_qty': 14,
        'loaded_qty': 60,
        'delivered_qty': 46,
        'volume_m3': 0.02,
        'weight_kg': 1.5,
      },
      {
        'name': 'Hydrolife',
        'category': 'Ichimliklar',
        'remaining_qty': 23,
        'loaded_qty': 59,
        'delivered_qty': 36,
        'volume_m3': 0.01,
        'weight_kg': 1.2,
      },
      {
        'name': 'Nestle Sut',
        'category': 'Sut',
        'remaining_qty': 9,
        'loaded_qty': 45,
        'delivered_qty': 36,
      },
    ]);
    expect(groups.length, 2);
    expect(groups.first.category, 'Ichimliklar');
    expect(groups.first.remainingQty, 37);
    expect(groups.first.volumeM3, closeTo(14 * 0.02 + 23 * 0.01, 0.0001));
    expect(groups.last.category, 'Sut');
    expect(groups.last.volumeM3, 0);
  });

  test('stockVolumeTotals skips missing volume', () {
    final t = stockVolumeTotals([
      {'remaining_qty': 2, 'loaded_qty': 5, 'volume_m3': 0.5, 'weight_kg': 2},
      {'remaining_qty': 1, 'loaded_qty': 1},
    ]);
    expect(t.remainingVolumeM3, 1.0);
    expect(t.loadedVolumeM3, 2.5);
    expect(t.remainingWeightKg, 4.0);
    expect(t.hasVolume, isTrue);
  });
}
