import 'package:flutter_test/flutter_test.dart';
import 'package:salesdoc_mobile/features/agent/sync/brand_sync_meta.dart';
import 'package:salesdoc_mobile/features/agent/sync/manual_sync_provider.dart';
import 'package:salesdoc_mobile/features/auth/auth_provider.dart';

void main() {
  test('successful full sync shows the loaded counts, not template numbers',
      () {
    const state = ManualSyncState(
      status: ManualSyncStatus.success,
      full: true,
      photosSent: 1,
      result: AgentSyncResult(
        ok: true,
        clients: 1,
        products: 45,
        prices: 190,
        orders: 2,
      ),
    );

    final steps = brandSyncVisibleSteps(state);
    final values = {for (final step in steps) step.label: step.kb};

    expect(values['Торговые точки'], '1');
    expect(values['Каталог и цены'], '45');
    expect(values['Заказы'], '2');
    expect(values['Фотоотчёты'], '1');
    expect(values.values, isNot(contains('342')));
    expect(values.values, isNot(contains('1 208')));
    expect(brandSyncDoneTitle(), 'Синхронизация завершена');
    expect(brandSyncContinueLabel(done: true), 'Продолжить');
  });

  test('running sync does not show template catalog counts', () {
    const state = ManualSyncState(
      status: ManualSyncStatus.running,
      full: true,
      progress: 0.4,
    );

    final steps = brandSyncVisibleSteps(state);
    expect(steps.map((s) => s.kb), isNot(contains('342')));
    expect(steps.map((s) => s.kb), isNot(contains('1 208')));
  });
}
