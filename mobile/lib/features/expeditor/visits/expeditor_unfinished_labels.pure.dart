/// Chornovik kartasi — holat va sana yorlig'i.
library;

String unfinishedStatusLabel(String status, {required bool uz}) {
  switch (status.trim().toLowerCase()) {
    case 'picking':
      return uz ? 'Yig\'ilmoqda' : 'Сборка';
    case 'delivering':
      return uz ? 'Yetkazilmoqda' : 'В пути';
    default:
      return uz ? 'Tugallanmagan' : 'Не завершён';
  }
}

String _two(int v) => v.toString().padLeft(2, '0');

String unfinishedWhenLabel(
  String? iso, {
  required DateTime today,
  required bool uz,
}) {
  if (iso == null || iso.isEmpty) return '';
  final dt = DateTime.tryParse(iso);
  if (dt == null) return '';
  final local = dt.toLocal();
  final day = DateTime(local.year, local.month, local.day);
  final t = DateTime(today.year, today.month, today.day);
  final stamp = '${_two(day.day)}.${_two(day.month)}';
  if (t.difference(day).inDays == 1) {
    return uz ? 'Kecha ($stamp)' : 'Вчера ($stamp)';
  }
  return stamp;
}
