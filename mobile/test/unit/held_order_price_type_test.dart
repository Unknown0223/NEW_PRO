import 'package:flutter_test/flutter_test.dart';
import 'package:salesdoc_mobile/features/agent/orders/held_order_price_type.dart';

void main() {
  group('normalizeHeldOrderPriceType', () {
    test('maps empty and default placeholder to retail', () {
      expect(normalizeHeldOrderPriceType(null), 'retail');
      expect(normalizeHeldOrderPriceType(''), 'retail');
      expect(normalizeHeldOrderPriceType('  '), 'retail');
      expect(normalizeHeldOrderPriceType('default'), 'retail');
      expect(normalizeHeldOrderPriceType('Default'), 'retail');
    });

    test('keeps real price type keys', () {
      expect(normalizeHeldOrderPriceType('retail'), 'retail');
      expect(normalizeHeldOrderPriceType('wholesale'), 'wholesale');
      expect(normalizeHeldOrderPriceType(' optom '), 'optom');
    });
  });
}
