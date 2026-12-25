import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:salesdoc_mobile/features/expeditor/returns/tezyuk_return_item_card.dart';
import 'package:salesdoc_mobile/features/expeditor/shared/tezyuk_expeditor_chrome.dart';

void main() {
  testWidgets('full return qty minus does not change the line', (tester) async {
    setExpeditorUiLocale('ru');
    var qty = 9.0;
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: TezyukReturnItemCard(
            product: const {
              'product_id': 1,
              'name': 'POMPI GIGA №-6',
              'max_qty': 9,
              'price': 96000,
            },
            qty: qty,
            cash: 0,
            sumMode: false,
            peresortName: null,
            locked: true,
            busy: false,
            onQty: (v) => qty = v,
            onCash: (_) {},
            onMode: (_) {},
            onMagnet: () {},
            onPeresort: () {},
            onUndo: () {},
          ),
        ),
      ),
    );

    await tester.tap(find.text('-'));
    await tester.pump();
    expect(qty, 9);
  });

  testWidgets('full return shows max summa and keeps Dona locked',
      (tester) async {
    setExpeditorUiLocale('ru');
    var mode = true;
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: TezyukReturnItemCard(
            product: const {
              'product_id': 1,
              'name': 'POMPI GIGA №-6',
              'max_qty': 9,
              'price': 96000,
            },
            qty: 0,
            cash: 864000,
            sumMode: true,
            peresortName: 'POMPI GIGA №-4',
            locked: true,
            busy: false,
            onQty: (_) {},
            onCash: (_) {},
            onMode: (v) => mode = v,
            onMagnet: () {},
            onPeresort: () {},
            onUndo: () {},
          ),
        ),
      ),
    );

    expect(find.text('864000'), findsOneWidget);
    expect(find.text('↳ POMPI GIGA №-4'), findsOneWidget);
    await tester.tap(find.text('Шт'));
    await tester.pump();
    expect(mode, isTrue);
    expect(find.text('-'), findsNothing);
  });
}
