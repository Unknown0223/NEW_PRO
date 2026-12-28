import 'package:flutter_test/flutter_test.dart';
import 'package:salesdoc_mobile/features/expeditor/returns/expeditor_return_clients.pure.dart';

void main() {
  final orders = [
    {
      'id': 11,
      'number': '4821',
      'client_id': 1,
      'client_name': 'Baraka Market',
      'client_phone': '+998901234567',
      'client_address': 'Chilonzor 9',
      'total_sum': 3240000,
    },
    {
      'id': 12,
      'number': '4825',
      'client_id': 1,
      'client_name': 'Baraka Market',
      'client_phone': '+998901234567',
      'client_address': 'Chilonzor 9',
      'total_sum': 1000000,
    },
    {
      'id': 13,
      'number': '4900',
      'client_id': 2,
      'client_name': 'Ziyo Minimarket',
      'total_sum': 500000,
    },
  ];

  test('groupReturnClients keeps unique clients and order counts', () {
    final clients = groupReturnClients(orders);
    expect(clients.length, 2);
    expect(clients.first.name, 'Baraka Market');
    expect(clients.first.orderCount, 2);
    expect(clients.last.name, 'Ziyo Minimarket');
  });

  test('searchReturnClients matches name phone address', () {
    final clients = groupReturnClients(orders);
    expect(searchReturnClients(clients, 'baraka').single.id, 1);
    expect(searchReturnClients(clients, '90123').single.id, 1);
    expect(searchReturnClients(clients, 'chilonzor').single.id, 1);
    expect(searchReturnClients(clients, 'yoq'), isEmpty);
  });

  test('ordersForReturnClient filters by client and order number', () {
    expect(ordersForReturnClient(orders, 1).length, 2);
    expect(searchReturnOrders(ordersForReturnClient(orders, 1), '4825').single['id'], 12);
  });

  test('lockedReturnClient keeps the visit client even without orders', () {
    final clients = groupReturnClients(orders);
    final found = lockedReturnClient(clients, 1, fallbackName: 'X');
    expect(found.name, 'Baraka Market');
    expect(found.orderCount, 2);

    final missing = lockedReturnClient(clients, 99, fallbackName: 'Nur Savdo');
    expect(missing.id, 99);
    expect(missing.name, 'Nur Savdo');
    expect(missing.orderCount, 0);
  });
}
