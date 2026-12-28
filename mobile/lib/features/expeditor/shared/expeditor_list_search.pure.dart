/// Tashrif / qarzdor ro'yxati — qidiruv va muddat filtri (UI dan mustaqil).
library;

bool _contains(String? raw, String q) {
  if (raw == null || raw.isEmpty) return false;
  return raw.toLowerCase().contains(q);
}

List<Map<String, dynamic>> searchExpeditorVisitRows(
  List<Map<String, dynamic>> rows,
  String query,
) {
  final q = query.trim().toLowerCase();
  if (q.isEmpty) return List.of(rows);
  return rows.where((r) {
    return _contains(r['client_name']?.toString(), q) ||
        _contains(r['address']?.toString(), q) ||
        _contains(r['order_number']?.toString(), q) ||
        _contains(r['name']?.toString(), q);
  }).toList();
}

List<Map<String, dynamic>> searchExpeditorDebtorRows(
  List<Map<String, dynamic>> rows,
  String query,
) {
  final q = query.trim().toLowerCase();
  if (q.isEmpty) return List.of(rows);
  return rows.where((r) {
    return _contains(r['name']?.toString(), q) ||
        _contains(r['address']?.toString(), q);
  }).toList();
}

bool expeditorDebtorIsOverdue(Map<String, dynamic> row, {DateTime? now}) {
  final raw = row['overdue_at']?.toString();
  if (raw == null || raw.isEmpty) return false;
  final dt = DateTime.tryParse(raw);
  if (dt == null) return false;
  final n = (now ?? DateTime.now()).toUtc();
  return n.difference(dt.toUtc()).inDays > 0;
}

List<Map<String, dynamic>> filterExpeditorDebtorRows(
  List<Map<String, dynamic>> rows,
  String filterKey, {
  DateTime? now,
}) {
  final key = filterKey.trim().toLowerCase();
  if (key.isEmpty || key == 'all') return List.of(rows);
  if (key == 'overdue') {
    return rows.where((r) => expeditorDebtorIsOverdue(r, now: now)).toList();
  }
  return List.of(rows);
}
