import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/mobile_api.dart';
import '../../../core/auth/session.dart';
import '../../../core/format/money_display.dart';
import '../../../core/time/work_region_time.dart';
import '../orders/orders_providers.dart';

double homeOrdersSumValue({
  required double? dashboardSum,
  required double localTodaySum,
}) {
  return dashboardSum ?? localTodaySum;
}

double? homeOrdersSumReady({
  required double? dashboardSum,
  required double? localTodaySum,
}) {
  if (dashboardSum != null) return dashboardSum;
  return localTodaySum;
}

String homeOrdersSumLabel(double value) => formatMoneySpaced(value);

double localOrdersSumToday(List<Map<String, dynamic>> orders, DateTime now) {
  var sum = 0.0;
  for (final order in orders) {
    final raw = order['created_at']?.toString();
    if (raw == null || raw.isEmpty) continue;
    final wr = toWorkRegionFromIso(raw);
    if (wr == null) continue;
    if (wr.year != now.year || wr.month != now.month || wr.day != now.day)
      continue;
    sum += parseMoneyAmount(
        order['total'] ?? order['total_sum'] ?? order['total_amount']);
  }
  return sum;
}

/// Bugungi buyurtmalar miqdori. Katalogdagi mahsulot soni emas.
double? homeTodayProductVolume(List<AgentOrderHistoryRow>? rows) {
  if (rows == null) return null;
  var qty = 0.0;
  for (final row in rows) {
    qty += row.qty;
  }
  return qty;
}

String homeTodayProductVolumeLabel(List<AgentOrderHistoryRow>? rows) {
  final qty = homeTodayProductVolume(rows);
  if (qty == null) return '—';
  if (qty == qty.roundToDouble()) return '${qty.round()}';
  return qty.toStringAsFixed(1);
}

final homeTodayOrdersProvider =
    FutureProvider<List<AgentOrderHistoryRow>>((ref) async {
  final slug = ref.watch(sessionProvider.select((s) => s.tenantSlug)) ?? '';
  if (slug.isEmpty) return const [];
  final now = workRegionNow();
  final date = ordersHistoryDateKey(DateTime(now.year, now.month, now.day));
  final result =
      await ref.read(mobileApiProvider).getOrdersHistory(slug, date: date);
  return result.orders;
});
