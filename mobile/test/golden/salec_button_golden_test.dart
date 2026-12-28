import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:salesdoc_mobile/core/design_system/salec_button.dart';
import 'package:salesdoc_mobile/core/theme/salec_theme.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  testWidgets('SalecButton filled golden', (tester) async {
    await tester.binding.setSurfaceSize(const Size(320, 120));
    addTearDown(() => tester.binding.setSurfaceSize(null));

    await tester.pumpWidget(
      MaterialApp(
        theme: SalecTheme.light(),
        home: const Scaffold(
          body: ColoredBox(
            color: Color(0xFFF4F6F8),
            child: Center(
              child: SizedBox(
                width: 200,
                child: SalecButton(
                  onPressed: _noop,
                  child: Text('Сохранить'),
                ),
              ),
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    await expectLater(
      find.byType(Scaffold),
      matchesGoldenFile('goldens/salec_button_filled.png'),
    );
  });
}

void _noop() {}
