/// Qaytarish — klient va zakaz tanlash (UI dan mustaqil).
library;

class ReturnClientOption {
  final int id;
  final String name;
  final String? phone;
  final String? address;
  final int orderCount;

  const ReturnClientOption({
    required this.id,
    required this.name,
    required this.phone,
    required this.address,
    required this.orderCount,
  });
}

bool _contains(String? raw, String q) {
  if (raw == null || raw.isEmpty) return false;
  return raw.toLowerCase().contains(q);
}

List<ReturnClientOption> groupReturnClients(List<Map<String, dynamic>> orders) {
  final map = <int, ReturnClientOption>{};
  final counts = <int, int>{};
  for (final o in orders) {
    final id = (o['client_id'] as num?)?.toInt();
    if (id == null || id <= 0) continue;
    counts[id] = (counts[id] ?? 0) + 1;
    map.putIfAbsent(
      id,
      () => ReturnClientOption(
        id: id,
        name: (o['client_name']?.toString() ?? '').trim(),
        phone: o['client_phone']?.toString(),
        address: o['client_address']?.toString(),
        orderCount: 0,
      ),
    );
  }
  final out = [
    for (final e in map.entries)
      ReturnClientOption(
        id: e.value.id,
        name: e.value.name,
        phone: e.value.phone,
        address: e.value.address,
        orderCount: counts[e.key] ?? 0,
      ),
  ];
  out.sort((a, b) => a.name.toLowerCase().compareTo(b.name.toLowerCase()));
  return out;
}

ReturnClientOption lockedReturnClient(
  List<ReturnClientOption> clients,
  int clientId, {
  String fallbackName = '',
}) {
  for (final c in clients) {
    if (c.id == clientId) return c;
  }
  return ReturnClientOption(
    id: clientId,
    name: fallbackName.trim(),
    phone: null,
    address: null,
    orderCount: 0,
  );
}

List<ReturnClientOption> searchReturnClients(
  List<ReturnClientOption> clients,
  String query,
) {
  final q = query.trim().toLowerCase();
  if (q.isEmpty) return List.of(clients);
  return clients.where((c) {
    return _contains(c.name, q) ||
        _contains(c.phone, q) ||
        _contains(c.address, q);
  }).toList();
}

List<Map<String, dynamic>> ordersForReturnClient(
  List<Map<String, dynamic>> orders,
  int clientId,
) {
  return orders
      .where((o) => (o['client_id'] as num?)?.toInt() == clientId)
      .toList();
}

List<Map<String, dynamic>> searchReturnOrders(
  List<Map<String, dynamic>> orders,
  String query,
) {
  final q = query.trim().toLowerCase();
  if (q.isEmpty) return List.of(orders);
  return orders.where((o) {
    return _contains(o['number']?.toString(), q) ||
        _contains(o['id']?.toString(), q);
  }).toList();
}

String returnOrderWhenLabel(String? iso, {required DateTime today, required bool uz}) {
  if (iso == null || iso.isEmpty) return '';
  final dt = DateTime.tryParse(iso)?.toLocal();
  if (dt == null) return '';
  final day = DateTime(dt.year, dt.month, dt.day);
  final t = DateTime(today.year, today.month, today.day);
  final diff = t.difference(day).inDays;
  if (diff == 0) return uz ? 'Bugun' : 'Сегодня';
  if (diff == 1) return uz ? 'Kecha' : 'Вчера';
  final d = day.day.toString().padLeft(2, '0');
  final m = day.month.toString().padLeft(2, '0');
  return '$d.$m';
}
