import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:salesdoc_mobile/core/theme/generated/salec_tokens.dart';
import 'package:salesdoc_mobile/core/theme/salec_role_accent.dart';
import 'package:salesdoc_mobile/core/theme/salec_theme.dart';

void main() {
  test('SalecTheme light uses token action primary, not Tezyuk cover green', () {
    final theme = SalecTheme.light();
    expect(theme.colorScheme.primary, SalecTokens.actionPrimary);
    expect(theme.colorScheme.primary, isNot(SalecTokens.roleTezyukCover));
    expect(theme.scaffoldBackgroundColor, SalecTokens.surfaceCanvas);
  });

  test('role accents stay distinct from global action primary where designed', () {
    expect(SalecRoleAccent.tezyukCover.color, SalecTokens.roleTezyukCover);
    expect(SalecRoleAccent.tezyukCover.color, isNot(SalecTokens.actionPrimary));
    expect(SalecRoleAccent.expeditor.color, SalecTokens.roleExpeditor);
    expect(SalecRoleAccent.agent.color, SalecTokens.roleAgent);
  });

  test('SalecThemeExtension exposes role accent without overriding action primary', () {
    final theme = SalecTheme.light(role: SalecRoleAccent.tezyukCover);
    expect(theme.colorScheme.primary, SalecTokens.actionPrimary);
    expect(theme.extension<SalecThemeExtension>()?.roleAccent, SalecTokens.roleTezyukCover);
  });
}
