import 'package:flutter_test/flutter_test.dart';
import 'package:salesdoc_mobile/features/agent/home/home_orders_sum.dart';

void main() {
  test('uses local today sum while dashboard is missing', () {
    expect(homeOrdersSumValue(dashboardSum: null, localTodaySum: 2154000),
        2154000);
  });

  test('does not treat an unloaded local sum as zero', () {
    expect(
      homeOrdersSumReady(dashboardSum: null, localTodaySum: null),
      isNull,
    );
    expect(
      homeOrdersSumReady(dashboardSum: null, localTodaySum: 0),
      0,
    );
  });

  test('label is spaced full amount not 2.2M', () {
    expect(homeOrdersSumLabel(2154000), '2 154 000');
  });
}
