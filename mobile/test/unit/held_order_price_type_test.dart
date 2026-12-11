import 'package:flutter_test/flutter_test.dart';
import 'package:salesdoc_mobile/features/agent/orders/held_order_price_type.dart';

void main() {
  group('normalizeHeldOrderPriceType', () {
    test('maps empty and default placeholder to null (backend catalog resolve)', () {
      expect(normalizeHeldOrderPriceType(null), isNull);
      expect(normalizeHeldOrderPriceType(''), isNull);
      expect(normalizeHeldOrderPriceType('  '), isNull);
      expect(normalizeHeldOrderPriceType('default'), isNull);
      expect(normalizeHeldOrderPriceType('Default'), isNull);
    });

    test('keeps real price type keys (aksit 1/2/3, names)', () {
      expect(normalizeHeldOrderPriceType('1'), '1');
      expect(normalizeHeldOrderPriceType('2'), '2');
      expect(normalizeHeldOrderPriceType('retail'), 'retail');
      expect(normalizeHeldOrderPriceType('wholesale'), 'wholesale');
      expect(normalizeHeldOrderPriceType(' optom '), 'optom');
    });
  });
}
