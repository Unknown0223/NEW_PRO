import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:salesdoc_mobile/core/design_system/salec_state_view.dart';
import 'package:salesdoc_mobile/core/theme/salec_theme.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  testWidgets('SalecStateView empty vs forbidden goldens', (tester) async {
    await tester.binding.setSurfaceSize(const Size(360, 240));
    addTearDown(() => tester.binding.setSurfaceSize(null));

    await tester.pumpWidget(
      MaterialApp(
        theme: SalecTheme.light(),
        home: const Scaffold(
          body: SalecStateView.empty(title: 'Нет данных'),
        ),
      ),
    );
    await tester.pumpAndSettle();
    await expectLater(
      find.byType(Scaffold),
      matchesGoldenFile('goldens/salec_state_empty.png'),
    );

    await tester.pumpWidget(
      MaterialApp(
        theme: SalecTheme.light(),
        home: const Scaffold(
          body: SalecStateView.forbidden(title: 'Нет доступа'),
        ),
      ),
    );
    await tester.pumpAndSettle();
    await expectLater(
      find.byType(Scaffold),
      matchesGoldenFile('goldens/salec_state_forbidden.png'),
    );
  });
}
