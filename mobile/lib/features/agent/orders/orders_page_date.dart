import 'orders_providers.dart';

String ordersHistoryDateOnPageOpen(DateTime workRegionNow) {
  return ordersHistoryDateKey(
    DateTime(workRegionNow.year, workRegionNow.month, workRegionNow.day),
  );
}
