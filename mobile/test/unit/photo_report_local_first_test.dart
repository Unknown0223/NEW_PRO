import 'package:flutter_test/flutter_test.dart';
import 'package:salesdoc_mobile/core/api/mobile_api.dart';
import 'package:salesdoc_mobile/core/sync/photo_report_local_first.dart';

void main() {
  test('returns queued row without waiting for flush', () async {
    var flushStarted = false;
    final queued = ClientPhotoReport(
      id: -3,
      imageUrl: r'C:\p\a.jpg',
      createdAt: '2026-12-12T12:00:00.000Z',
    );
    final started = DateTime.now();
    final row = await savePhotoReportLocalFirst(
      enqueue: () async => queued,
      startFlush: () {
        flushStarted = true;
      },
    );
    expect(row?.id, -3);
    expect(flushStarted, isTrue);
    expect(DateTime.now().difference(started).inMilliseconds, lessThan(200));
  });

  test('does not start flush when enqueue returns null', () async {
    var flushStarted = false;
    final row = await savePhotoReportLocalFirst(
      enqueue: () async => null,
      startFlush: () => flushStarted = true,
    );
    expect(row, isNull);
    expect(flushStarted, isFalse);
  });
}
