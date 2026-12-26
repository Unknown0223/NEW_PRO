/// Sof: bugungi punchlardan ish vaqti (Stitch «Bugungi ish vaqti»).
library;

DateTime? _punchAt(Map<String, dynamic> p, DateTime today) {
  final raw = (p['occurred_at'] ??
          p['punched_at'] ??
          p['created_at'] ??
          p['local_time'] ??
          p['time'] ??
          '')
      .toString();
  final parsed = DateTime.tryParse(raw);
  if (parsed != null) return parsed.toLocal();
  final m = RegExp(r'(\d{2}):(\d{2})').firstMatch(raw);
  if (m == null) return null;
  return DateTime(
    today.year,
    today.month,
    today.day,
    int.parse(m.group(1)!),
    int.parse(m.group(2)!),
  );
}

bool _isIn(Map<String, dynamic> p) {
  final dir = (p['direction'] ?? p['dir'] ?? '').toString().toUpperCase();
  final role = (p['role_in_day'] ?? '').toString().toLowerCase();
  return dir == 'IN' || role == 'in';
}

/// Birinchi valid IN dan oxirgi OUT gacha; OUT bo'lmasa — [now] gacha.
/// IN yo'q bo'lsa `null`.
Duration? attendanceWorkedDuration(
  List<Map<String, dynamic>> punches,
  DateTime now,
) {
  DateTime? firstIn;
  DateTime? lastOut;
  for (final p in punches) {
    if (p['is_valid'] == false) continue;
    final at = _punchAt(p, now);
    if (at == null) continue;
    if (_isIn(p)) {
      if (firstIn == null || at.isBefore(firstIn)) firstIn = at;
    } else if (lastOut == null || at.isAfter(lastOut)) {
      lastOut = at;
    }
  }
  if (firstIn == null) return null;
  final end = (lastOut != null && lastOut.isAfter(firstIn)) ? lastOut : now;
  final d = end.difference(firstIn);
  return d.isNegative ? Duration.zero : d;
}

/// `HH:MM:SS` (soat 99 dan oshmaydi).
String attendanceDurationClock(Duration? d) {
  if (d == null) return '--:--:--';
  String two(int v) => v.toString().padLeft(2, '0');
  final h = d.inHours.clamp(0, 99);
  return '${two(h)}:${two(d.inMinutes % 60)}:${two(d.inSeconds % 60)}';
}
