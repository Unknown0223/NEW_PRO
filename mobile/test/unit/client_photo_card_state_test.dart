import 'package:flutter_test/flutter_test.dart';
import 'package:salesdoc_mobile/core/api/mobile_api.dart';
import 'package:salesdoc_mobile/features/agent/clients/client_photo_card_state.dart';

void main() {
  test('pending photo is visible before server list arrives', () {
    final pending = [
      ClientPhotoReport(
        id: -1,
        imageUrl: r'C:\p\a.jpg',
        createdAt: DateTime.now().toUtc().toIso8601String(),
      ),
    ];
    final shown =
        clientCardPhotosPendingFirst(pending: pending, server: const []);
    expect(shown.single.id, -1);
  });

  test('required photo counts a pending local row before the server list', () {
    final pending = [
      ClientPhotoReport(
        id: -2,
        imageUrl: r'C:\p\b.jpg',
        createdAt: DateTime.now().toUtc().toIso8601String(),
      ),
    ];
    expect(
      requiredPhotoPresentToday(pending: pending, server: const []),
      isTrue,
    );
    expect(
      requiredPhotoPresentToday(pending: const [], server: const []),
      isFalse,
    );
  });

  test('strip spinner only when empty and loading, never while capturing', () {
    expect(
      clientPhotoStripShowsSpinner(
          photosLoading: true, photosEmpty: true, capturing: false),
      isTrue,
    );
    expect(
      clientPhotoStripShowsSpinner(
          photosLoading: true, photosEmpty: false, capturing: false),
      isFalse,
    );
    expect(
      clientPhotoStripShowsSpinner(
          photosLoading: false, photosEmpty: true, capturing: true),
      isFalse,
    );
  });
}
