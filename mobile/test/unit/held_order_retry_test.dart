import 'package:flutter_test/flutter_test.dart';
import 'package:salesdoc_mobile/features/agent/orders/held_order_retry.dart';

void main() {
  group('heldOrderRetryDelay', () {
    test('network-ish failures retry in 30s', () {
      expect(heldOrderRetryDelay(), const Duration(seconds: 30));
      expect(heldOrderRetryDelay(statusCode: 500), const Duration(seconds: 30));
      expect(heldOrderRetryDelay(statusCode: 401), const Duration(seconds: 30));
      expect(heldOrderRetryDelay(apiCode: 'UnknownThing'), const Duration(seconds: 30));
    });

    test('business rejects wait 5 minutes (no timer spam)', () {
      expect(
        heldOrderRetryDelay(apiCode: 'PhotoReportRequired'),
        const Duration(minutes: 5),
      );
      expect(heldOrderRetryDelay(apiCode: 'NoPrice'), const Duration(minutes: 5));
      expect(heldOrderRetryDelay(apiCode: 'BadWarehouse'), const Duration(minutes: 5));
      expect(heldOrderRetryDelay(statusCode: 400), const Duration(minutes: 5));
      expect(heldOrderRetryDelay(statusCode: 403), const Duration(minutes: 5));
    });
  });
}
