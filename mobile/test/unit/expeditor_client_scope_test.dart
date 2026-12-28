import 'package:flutter_test/flutter_test.dart';
import 'package:salesdoc_mobile/features/expeditor/shared/expeditor_client_scope.dart';

void main() {
  test('parseOptionalClientId reads visit client query', () {
    expect(parseOptionalClientId('55'), 55);
    expect(parseOptionalClientId(''), isNull);
    expect(parseOptionalClientId('0'), isNull);
  });

  test('filterOrdersByClientId keeps only the started-visit client', () {
    final orders = [
      {'id': 1, 'client_id': 10},
      {'id': 2, 'client_id': 11},
      {'id': 3, 'client_id': 10},
    ];
    expect(
      filterOrdersByClientId(orders, 10).map((o) => o['id']).toList(),
      [1, 3],
    );
    expect(filterOrdersByClientId(orders, null), orders);
  });

  test('debtors list opens the client card directly', () {
    expect(expeditorDebtorCardPath(55), '/exp-debtor-client/55');
  });

  test('visit payment and return stay on the same client', () {
    expect(expeditorVisitPaymentsPath(55), '/payments?client_id=55');
    expect(expeditorVisitReturnsPath(55), '/exp-return-by-order?client_id=55');
    expect(
      expeditorVisitReturnsPath(55, clientName: 'Baraka Market'),
      '/exp-return-by-order?client_id=55&client_name=Baraka%20Market',
    );
  });
}
