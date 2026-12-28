import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:salesdoc_mobile/features/expeditor/returns/tezyuk_return_confirm.dart';
import 'package:salesdoc_mobile/features/expeditor/returns/tezyuk_return_kind.dart';
import 'package:salesdoc_mobile/features/expeditor/shared/tezyuk_expeditor_chrome.dart';

void main() {
  testWidgets('confirm undo clears peresort line', (tester) async {
    setExpeditorUiLocale('uz');
    addTearDown(() => setExpeditorUiLocale('ru'));
    var undoneId = 0;
    var undoneSale = false;
    await tester.pumpWidget(
      MaterialApp(
        home: Builder(
          builder: (context) => TextButton(
            onPressed: () {
              showTezyukReturnConfirm(
                context: context,
                kind: TezyukReturnKind.qisman,
                clientName: '555 dorixona',
                orderNo: 'qq_d0_5357',
                saleRows: [
                  {
                    'product_id': 150,
                    'name': 'POMPI MINI №-5',
                    'qty': 1,
                    'sum': 25500,
                    'cash': 0,
                    'peresort': 'POMPI MINI №-6',
                  },
                ],
                bonusRows: const [],
                saleSum: 25500,
                skidkaPct: 0,
                skidka: 0,
                bonusCash: 0,
                debt: 0,
                grand: 25500,
                onUndoPeresort: (id, sale) {
                  undoneId = id;
                  undoneSale = sale;
                },
              );
            },
            child: const Text('open'),
          ),
        ),
      ),
    );
    await tester.tap(find.text('open'));
    await tester.pumpAndSettle();
    expect(find.text('Qaytarish'), findsOneWidget);
    expect(find.text('↳ POMPI MINI №-6'), findsOneWidget);
    await tester.tap(find.text('Qaytarish'));
    await tester.pumpAndSettle();
    expect(undoneId, 150);
    expect(undoneSale, isTrue);
    expect(find.text('Qaytarish'), findsNothing);
    expect(find.text('↳ POMPI MINI №-6'), findsNothing);
  });
}
