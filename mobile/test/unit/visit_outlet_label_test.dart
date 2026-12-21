import 'package:flutter_test/flutter_test.dart';
import 'package:salesdoc_mobile/core/ui/visit_outlet_label.dart';

void main() {
  test('visit secondary label has no client code', () {
    expect(visitOutletSecondaryLabel(visitDays: 'Пн'), isNot(contains('g2_')));
    expect(visitOutletSecondaryLabel(visitDays: 'Пн'), 'Пн');
  });

  test('visit action subtitle keeps category and drops client code', () {
    expect(
      visitActionSubtitle(code: 'g2_and_12', category: 'Витрина'),
      'Категория Витрина',
    );
    expect(visitActionSubtitle(code: 'g2_and_12', category: ''), isEmpty);
  });
}
