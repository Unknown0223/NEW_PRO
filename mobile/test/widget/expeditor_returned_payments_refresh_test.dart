import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:salesdoc_mobile/features/expeditor/expeditor_providers.dart';
import 'package:salesdoc_mobile/features/expeditor/payments/expeditor_returned_payments_banner.dart';
import 'package:salesdoc_mobile/features/expeditor/payments/expeditor_returned_payments_poller.dart';
import 'package:salesdoc_mobile/features/expeditor/shared/tezyuk_expeditor_chrome.dart';

void main() {
  testWidgets('cashier returned payment stays visible on the banner',
      (tester) async {
    setExpeditorUiLocale('ru');
    final expires =
        DateTime.now().add(const Duration(minutes: 20)).toUtc().toIso8601String();
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          expeditorReturnedPaymentsProvider.overrideWith(
            (ref) async => [
              {
                'client_name': 'Dismart',
                'amount': 1000000,
                'expires_at': expires,
                'reason': null,
              },
            ],
          ),
        ],
        child: const MaterialApp(
          home: Scaffold(body: ExpeditorReturnedPaymentsBanner()),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.textContaining('Dismart'), findsOneWidget);
    expect(find.textContaining('Возвращено оплат'), findsOneWidget);
  });

  testWidgets('poller refetches returned payments after resume', (tester) async {
    var fetches = 0;
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          expeditorReturnedPaymentsProvider.overrideWith((ref) async {
            fetches += 1;
            return const <Map<String, dynamic>>[];
          }),
        ],
        child: MaterialApp(
          home: ExpeditorReturnedPaymentsPoller(
            child: Consumer(
              builder: (context, ref, _) {
                ref.watch(expeditorReturnedPaymentsProvider);
                return const SizedBox();
              },
            ),
          ),
        ),
      ),
    );
    await tester.pump();
    expect(fetches, 1);

    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.paused);
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
    await tester.pump();
    expect(fetches, 2);

    await tester.pump(const Duration(seconds: 15));
    expect(fetches, 3);
  });

  testWidgets('cashier return appears on the banner after resume',
      (tester) async {
    setExpeditorUiLocale('ru');
    var fetches = 0;
    final expires =
        DateTime.now().add(const Duration(minutes: 20)).toUtc().toIso8601String();
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          expeditorReturnedPaymentsProvider.overrideWith((ref) async {
            fetches += 1;
            if (fetches == 1) return const <Map<String, dynamic>>[];
            return [
              {
                'client_name': 'Dismart',
                'amount': 1000000,
                'expires_at': expires,
                'reason': null,
              },
            ];
          }),
        ],
        child: const MaterialApp(
          home: Scaffold(
            body: ExpeditorReturnedPaymentsPoller(
              child: ExpeditorReturnedPaymentsBanner(),
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.textContaining('Dismart'), findsNothing);

    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.paused);
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
    await tester.pumpAndSettle();
    expect(find.textContaining('Dismart'), findsOneWidget);
    expect(find.textContaining('Возвращено оплат'), findsOneWidget);
  });
}
