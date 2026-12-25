import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:salesdoc_mobile/features/expeditor/returns/tezyuk_return_bonus.dart';
import 'package:salesdoc_mobile/features/expeditor/returns/tezyuk_return_kind.dart';
import 'package:salesdoc_mobile/features/expeditor/shared/tezyuk_expeditor_chrome.dart';

void main() {
  testWidgets('bonus products group by category and collapse', (tester) async {
    setExpeditorUiLocale('ru');
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: TezyukReturnBonusSection(
            kind: TezyukReturnKind.qisman,
            items: [
              {
                'product_id': 1,
                'name': 'POMPI GIGA №-1',
                'category_name': 'GIGA',
                'max_qty': 1,
                'price': 0,
              },
              {
                'product_id': 2,
                'name': 'POMPI TURSIK №-3',
                'category_name': 'TURSIK',
                'max_qty': 1,
                'price': 0,
              },
            ],
            qty: const {},
            cash: const {},
            sumMode: const {},
            peresortName: const {},
            busy: false,
            onQty: (_, __) {},
            onCash: (_, __) {},
            onMode: (_, __) {},
            onMagnet: (_) {},
            onPeresort: (_) {},
            onUndoPeresort: (_) {},
          ),
        ),
      ),
    );

    expect(find.text('GIGA'), findsOneWidget);
    expect(find.text('TURSIK'), findsOneWidget);
    expect(find.text('Товаров: 1'), findsNWidgets(2));
    expect(find.text('POMPI GIGA №-1'), findsOneWidget);
    expect(find.text('POMPI TURSIK №-3'), findsNothing);

    await tester.tap(find.text('GIGA'));
    await tester.pumpAndSettle();
    expect(find.text('POMPI GIGA №-1'), findsNothing);

    await tester.tap(find.text('TURSIK'));
    await tester.pumpAndSettle();
    expect(find.text('POMPI TURSIK №-3'), findsOneWidget);
    expect(find.text('POMPI GIGA №-1'), findsNothing);
  });
}
