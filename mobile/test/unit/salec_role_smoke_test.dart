import 'package:flutter_test/flutter_test.dart';
import 'package:salesdoc_mobile/core/theme/generated/salec_tokens.dart';
import 'package:salesdoc_mobile/core/theme/salec_role_accent.dart';
import 'package:salesdoc_mobile/core/theme/salec_theme.dart';
import 'package:salesdoc_mobile/core/theme/tezyuk_theme.dart';

void main() {
  group('per-role theme smoke', () {
    for (final role in SalecRoleAccent.values) {
      test('$role keeps ColorScheme.primary as action primary', () {
        final theme = SalecTheme.light(role: role);
        expect(theme.colorScheme.primary, SalecTokens.actionPrimary);
        expect(theme.extension<SalecThemeExtension>()?.roleKey, role);
        expect(theme.extension<SalecThemeExtension>()?.roleAccent, role.color);
      });
    }

    test('tezyuk product theme smoke', () {
      final theme = buildTezyukTheme();
      expect(theme.colorScheme.primary, SalecTokens.actionPrimary);
      expect(theme.colorScheme.secondary, SalecTokens.roleTezyukCover);
    });
  });
}
