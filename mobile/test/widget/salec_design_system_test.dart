import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:salesdoc_mobile/core/design_system/salec_button.dart';
import 'package:salesdoc_mobile/core/design_system/salec_state_view.dart';
import 'package:salesdoc_mobile/core/design_system/salec_status_badge.dart';
import 'package:salesdoc_mobile/core/theme/generated/salec_tokens.dart';
import 'package:salesdoc_mobile/core/theme/salec_theme.dart';

Widget _wrap(Widget child) {
  return MaterialApp(
    theme: SalecTheme.light(),
    home: Scaffold(body: Center(child: child)),
  );
}

void main() {
  testWidgets('SalecButton filled uses action primary, not Tezyuk cover', (tester) async {
    await tester.pumpWidget(
      _wrap(SalecButton(onPressed: () {}, child: const Text('Сохранить'))),
    );
    final material = tester.widget<Material>(
      find.descendant(of: find.byType(SalecButton), matching: find.byType(Material)).first,
    );
    expect(material.color, SalecTokens.actionPrimary);
    expect(material.color, isNot(SalecTokens.roleTezyukCover));
  });

  testWidgets('empty and forbidden state views stay distinct', (tester) async {
    await tester.pumpWidget(_wrap(const SalecStateView.empty(title: 'Нет данных')));
    expect(find.byKey(const ValueKey('salec-state-empty')), findsOneWidget);
    expect(find.byKey(const ValueKey('salec-state-forbidden')), findsNothing);

    await tester.pumpWidget(_wrap(const SalecStateView.forbidden(title: 'Нет доступа')));
    expect(find.byKey(const ValueKey('salec-state-forbidden')), findsOneWidget);
    expect(find.text('Нет доступа'), findsOneWidget);
  });

  testWidgets('SalecStatusBadge renders tone label', (tester) async {
    await tester.pumpWidget(
      _wrap(const SalecStatusBadge(tone: SalecStatusTone.success, label: 'Ок')),
    );
    expect(find.text('Ок'), findsOneWidget);
  });
}
