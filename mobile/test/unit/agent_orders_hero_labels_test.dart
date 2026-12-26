import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:salesdoc_mobile/core/ui/agent_ui_extended.dart';

void main() {
  testWidgets('orders summary labels are Russian', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(
          body: AgentOrdersHeroCard(
            totalSum: '0',
            totalCount: 0,
            inProgressCount: 0,
            debtLabel: '0',
          ),
        ),
      ),
    );

    expect(find.text('МОИ ЗАКАЗЫ'), findsOneWidget);
    expect(find.text('Всего'), findsOneWidget);
    expect(find.text('Долг'), findsOneWidget);
    expect(find.text('МЕНИНГ ЗАКАЗЛАРИМ'), findsNothing);
    expect(find.text('Жами'), findsNothing);
    expect(find.text('Қарз'), findsNothing);
  });
}
