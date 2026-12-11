import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:salesdoc_mobile/core/theme/generated/salec_tokens.dart';
import 'package:salesdoc_mobile/core/theme/salec_role_accent.dart';
import 'package:salesdoc_mobile/core/theme/tezyuk_colors.dart';
import 'package:salesdoc_mobile/core/theme/tezyuk_theme.dart';

void main() {
  test('TezyukColors.primary is cover accent, not global action primary', () {
    expect(TezyukColors.primary, SalecTokens.roleTezyukCover);
    expect(TezyukColors.primary, isNot(SalecTokens.actionPrimary));
    expect(TezyukColors.background, SalecTokens.surfaceCanvas);
    expect(TezyukColors.surfaceBright, SalecTokens.surfaceCard);
    expect(TezyukColors.surfaceContainerLow, SalecTokens.surfaceMuted);
    expect(TezyukColors.outlineVariant, SalecTokens.borderStrong);
    expect(TezyukColors.primaryContainer, SalecTokens.softPrimaryMax);
    expect(TezyukColors.outline, SalecTokens.textSecondary);
  });

  test('Tezyuk soft status washes bridge to SalecTokens soft status', () {
    expect(TezyukColors.errorContainer, SalecTokens.softDanger);
    expect(TezyukColors.warningContainer, SalecTokens.softWarning);
    expect(TezyukColors.successContainer, SalecTokens.softSuccess);
    expect(TezyukColors.onWarningContainer, SalecTokens.softOnWarning);
    expect(TezyukColors.onSuccessContainer, SalecTokens.softOnSuccess);
    expect(TezyukColors.error, SalecTokens.statusDanger);
    expect(TezyukColors.warning, SalecTokens.statusWarning);
    expect(TezyukColors.success, SalecTokens.statusSuccess);
  });


  test('buildTezyukTheme keeps action primary separate from cover accent', () {
    final theme = buildTezyukTheme();
    expect(theme.colorScheme.primary, SalecTokens.actionPrimary);
    expect(theme.colorScheme.secondary, SalecTokens.roleTezyukCover);
    expect(theme.scaffoldBackgroundColor, TezyukColors.background);
    expect(
      theme.extension<SalecThemeExtension>()?.roleAccent,
      SalecTokens.roleTezyukCover,
    );
    expect(
      theme.bottomNavigationBarTheme.selectedItemColor,
      TezyukColors.primary,
    );
  });
}
