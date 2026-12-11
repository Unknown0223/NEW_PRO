import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:salesdoc_mobile/core/auth/session.dart';

class _MutableSession extends SessionManager {
  _MutableSession() : super(const FlutterSecureStorage());

  void replace(SessionState next) => state = next;
}

void main() {
  test('sinxron yangilansa ro‘yxat qayta so‘ralmaydi, slug o‘zgasa so‘raladi', () async {
    final session = _MutableSession();
    final container = ProviderContainer(
      overrides: [sessionProvider.overrideWith((ref) => session)],
    );
    addTearDown(container.dispose);

    var fetches = 0;
    final debtorsLike = FutureProvider<String>((ref) async {
      fetches += 1;
      return watchSessionTenantSlug(ref);
    });

    final sub = container.listen(debtorsLike, (_, __) {});
    addTearDown(sub.close);
    expect(await container.read(debtorsLike.future), '');
    expect(fetches, 1);

    session.replace(session.state.copyWith(lastSyncAt: '2026-12-07T10:00:00Z', bootstrapped: true));
    await Future<void>.delayed(Duration.zero);
    expect(fetches, 1);
    expect(container.read(debtorsLike).valueOrNull, '');

    session.replace(session.state.copyWith(tenantSlug: 'aksit'));
    expect(await container.read(debtorsLike.future), 'aksit');
    expect(fetches, 2);
  });
}
