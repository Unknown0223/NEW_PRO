import 'package:flutter_test/flutter_test.dart';
import 'package:salesdoc_mobile/core/l10n/app_strings_ru.dart';
import 'package:salesdoc_mobile/features/agent/home/last_created_order_banner.dart';

void main() {
  test('created banner shows order number title', () {
    const banner = LastCreatedOrderBanner(
      number: '95709',
      clientName: 'MILLION MARKET',
    );
    expect(banner.title, S.orderCreatedBanner('95709'));
    expect(banner.subtitle, 'MILLION MARKET');
    expect(banner.queued, isFalse);
  });

  test('queued banner does not pretend server number exists', () {
    const banner = LastCreatedOrderBanner(
      number: '12',
      clientName: 'MILLION MARKET',
      queued: true,
    );
    expect(banner.title, S.orderQueuedBanner);
    expect(banner.subtitle, 'MILLION MARKET');
  });

  test('falls back to hint when client name empty', () {
    const created = LastCreatedOrderBanner(number: '1');
    expect(created.subtitle, S.orderCreatedBannerHint);
    const queued = LastCreatedOrderBanner(number: '1', queued: true);
    expect(queued.subtitle, S.orderQueuedBannerHint);
  });
}
