import 'package:flutter_test/flutter_test.dart';
import 'package:salesdoc_mobile/features/expeditor/shared/expeditor_list_search.pure.dart';

void main() {
  test('searchExpeditorVisitRows matches name, address, order number', () {
    final rows = [
      {
        'client_name': 'Baraka Market',
        'address': 'Chilonzor 9',
        'order_number': '4821',
      },
      {
        'client_name': 'Istiqlol Savdo',
        'address': 'Uchtepa',
        'order_number': '4825',
      },
    ];
    expect(searchExpeditorVisitRows(rows, 'baraka').length, 1);
    expect(searchExpeditorVisitRows(rows, 'uchtepa').length, 1);
    expect(searchExpeditorVisitRows(rows, '4825').length, 1);
    expect(searchExpeditorVisitRows(rows, '').length, 2);
    expect(searchExpeditorVisitRows(rows, 'yoq').length, 0);
  });

  test('searchExpeditorDebtorRows matches name and address', () {
    final rows = [
      {'name': 'Fayz Superstore', 'address': 'Sergeli'},
      {'name': 'Nur Savdo', 'address': 'Chilonzor'},
    ];
    expect(searchExpeditorDebtorRows(rows, 'fayz').single['name'], 'Fayz Superstore');
    expect(searchExpeditorDebtorRows(rows, 'chilonzor').length, 1);
  });

  test('filterExpeditorDebtorRows overdue keeps only past due', () {
    final now = DateTime.utc(2026, 12, 24);
    final rows = [
      {'name': 'A', 'overdue_at': '2026-12-20T00:00:00.000Z'},
      {'name': 'B', 'overdue_at': '2026-12-24T00:00:00.000Z'},
      {'name': 'C'},
    ];
    expect(
      filterExpeditorDebtorRows(rows, 'overdue', now: now).map((r) => r['name']),
      ['A'],
    );
    expect(filterExpeditorDebtorRows(rows, 'all', now: now).length, 3);
  });
}
