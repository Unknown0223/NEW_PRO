import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:salesdoc_mobile/core/theme/app_colors.dart';
import 'package:salesdoc_mobile/core/theme/app_theme.dart';
import 'package:salesdoc_mobile/core/theme/flutter_role_migration_backlog.dart';
import 'package:salesdoc_mobile/core/theme/generated/salec_tokens.dart';
import 'package:salesdoc_mobile/core/theme/salec_role_accent.dart';

void main() {
  test('Agent AppTheme bridges to SalecTheme action primary', () {
    expect(AppTheme.lightTheme.colorScheme.primary, SalecTokens.actionPrimary);
    expect(AppTheme.darkTheme.colorScheme.primary, SalecTokens.actionPrimary);
    expect(AppColors.primary, SalecTokens.actionPrimary);
    expect(AppTheme.roleAccent('agent'), SalecTokens.roleAgent);
    expect(
      AppTheme.roleTheme('agent').extension<SalecThemeExtension>()?.roleKey,
      SalecRoleAccent.agent,
    );
  });

  test('Cashier role theme keeps action primary with cashier accent extension', () {
    final theme = AppTheme.roleTheme('cashier');
    expect(theme.colorScheme.primary, SalecTokens.actionPrimary);
    expect(theme.extension<SalecThemeExtension>()?.roleKey, SalecRoleAccent.cashier);
    expect(theme.extension<SalecThemeExtension>()?.roleAccent, SalecTokens.roleCashier);
    expect(
      AppTheme.darkRoleTheme('cashier').extension<SalecThemeExtension>()?.roleKey,
      SalecRoleAccent.cashier,
    );
  });

  test('Supervisor role theme keeps action primary with supervisor accent', () {
    final theme = AppTheme.roleTheme('supervisor');
    expect(theme.colorScheme.primary, SalecTokens.actionPrimary);
    expect(theme.extension<SalecThemeExtension>()?.roleKey, SalecRoleAccent.supervisor);
    expect(theme.extension<SalecThemeExtension>()?.roleAccent, SalecTokens.roleSupervisor);
  });

  test('Expeditor role theme keeps action primary with expeditor accent', () {
    final theme = AppTheme.roleTheme('expeditor');
    expect(theme.colorScheme.primary, SalecTokens.actionPrimary);
    expect(theme.extension<SalecThemeExtension>()?.roleKey, SalecRoleAccent.expeditor);
    expect(theme.extension<SalecThemeExtension>()?.roleAccent, SalecTokens.roleExpeditor);
  });

  test('Cover role maps to tezyukCover accent without stealing action primary', () {
    final theme = AppTheme.roleTheme('cover');
    expect(theme.colorScheme.primary, SalecTokens.actionPrimary);
    expect(theme.extension<SalecThemeExtension>()?.roleKey, SalecRoleAccent.tezyukCover);
    expect(theme.extension<SalecThemeExtension>()?.roleAccent, SalecTokens.roleTezyukCover);
  });

  test('Attendance role theme uses attendance accent channel', () {
    final theme = AppTheme.roleTheme('attendance');
    expect(theme.colorScheme.primary, SalecTokens.actionPrimary);
    expect(theme.extension<SalecThemeExtension>()?.roleKey, SalecRoleAccent.attendance);
    // Token hex may still match actionPrimary (agent family) — channel is roleAccent, not ColorScheme.primary.
    expect(theme.extension<SalecThemeExtension>()?.roleAccent, SalecRoleAccent.attendance.color);
  });

  test('role migration backlog lists agent as migrated', () {
    expect(flutterRoleMigrationOrder.first, 'agent');
    expect(flutterRoleMigrationStatus['agent'], 'migrated-theme');
    expect(flutterRoleMigrationStatus['cashier'], contains('migrated-theme'));
    expect(flutterRoleMigrationStatus['supervisor'], contains('migrated-theme'));
    expect(flutterRoleMigrationStatus['expeditor/tezyuk'], contains('migrated-theme-core'));
    expect(flutterRoleMigrationStatus['attendance'], contains('partial-theme'));
    expect(flutterRoleMigrationStatus['cover'], contains('partial-theme'));
    expect(flutterShellMigrated, isNotEmpty);
    expect(flutterThemeBacklog, isNotEmpty);
    expect(flutterStage5RegressionReady, isTrue);
  });

  testWidgets('salecRoleAccentOf reads cover roleAccent from Theme', (tester) async {
    Color? seen;
    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.roleTheme('cover'),
        home: Builder(
          builder: (context) {
            seen = salecRoleAccentOf(context);
            return const SizedBox.shrink();
          },
        ),
      ),
    );
    expect(seen, SalecTokens.roleTezyukCover);
    expect(seen, isNot(SalecTokens.actionPrimary));
  });

  test('Flutter theme backlog records Tezyuk soft/cover done and honest deferrals', () {
    expect(
      flutterThemeBacklog.any((e) => e.contains('Tezyuk residual status soft')),
      isFalse,
    );
    expect(
      flutterThemeBacklog.any((e) => e.contains('cover-accent chrome')),
      isFalse,
    );
    expect(
      flutterThemeBacklog.any((e) => e.contains('DEFERRED forever') && e.contains('deep widget')),
      isTrue,
    );
    expect(
      flutterThemeBacklog.any((e) => e.contains('Wire AppTypography')),
      isFalse,
    );
    expect(flutterShellMigrated, contains('AppTypography scale → SalecTokens.type*'));
    expect(
      flutterThemeBacklog.any((e) => e.contains('payments/queue/returns')),
      isFalse,
    );
    expect(flutterShellMigrated, contains('Tezyuk soft status washes → SalecTokens.soft*'));
    expect(
      flutterShellMigrated,
      contains('Tezyuk cover-accent chrome (chips/steps/cards/spinners) → roleTezyukCover'),
    );
    expect(flutterShellMigrated, contains('Tezyuk payments screen action → SalecButton'));
    expect(flutterStage5Regression, contains('test/unit/tezyuk_cover_chrome_test.dart'));

    expect(flutterRoleMigrationOrder, equals([
      'agent',
      'cashier',
      'supervisor',
      'expeditor/tezyuk',
      'attendance',
      'cover',
    ]));
  });
}
