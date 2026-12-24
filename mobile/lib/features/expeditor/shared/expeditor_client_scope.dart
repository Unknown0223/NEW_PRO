int? parseOptionalClientId(String? raw) {
  if (raw == null || raw.trim().isEmpty) return null;
  final n = int.tryParse(raw.trim());
  if (n == null || n < 1) return null;
  return n;
}

List<Map<String, dynamic>> filterOrdersByClientId(
  List<Map<String, dynamic>> orders,
  int? clientId,
) {
  if (clientId == null || clientId < 1) return orders;
  return orders.where((o) {
    final id = o['client_id'];
    if (id is int) return id == clientId;
    return int.tryParse(id?.toString() ?? '') == clientId;
  }).toList();
}

String expeditorDebtorCardPath(int clientId) => '/exp-debtor-client/$clientId';

String expeditorVisitPaymentsPath(int clientId) => '/payments?client_id=$clientId';

String expeditorVisitReturnsPath(int clientId, {String? clientName}) {
  final name = clientName?.trim() ?? '';
  final base = '/exp-return-by-order?client_id=$clientId';
  return name.isEmpty ? base : '$base&client_name=${Uri.encodeComponent(name)}';
}
