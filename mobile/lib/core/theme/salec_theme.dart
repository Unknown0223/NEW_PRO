import 'package:flutter/material.dart';

import 'app_typography.dart';
import 'generated/salec_tokens.dart';
import 'salec_role_accent.dart';

/// Unified Sales Arena ThemeData built from [SalecTokens].
///
/// Action primary is always [SalecTokens.actionPrimary].
/// Role greens (Tezyuk cover, expeditor, …) live on [SalecThemeExtension].
abstract final class SalecTheme {
  static ThemeData light({SalecRoleAccent role = SalecRoleAccent.agent}) {
    final scheme = ColorScheme.fromSeed(
      seedColor: SalecTokens.actionPrimary,
      brightness: Brightness.light,
      primary: SalecTokens.actionPrimary,
      onPrimary: SalecTokens.actionOnPrimary,
      secondary: role.color,
      onSecondary: SalecTokens.actionOnPrimary,
      surface: SalecTokens.surfaceCard,
      onSurface: SalecTokens.textPrimary,
      error: SalecTokens.statusDanger,
    );

    return ThemeData(
      useMaterial3: true,
      brightness: Brightness.light,
      colorScheme: scheme,
      scaffoldBackgroundColor: SalecTokens.surfaceCanvas,
      fontFamily: 'Roboto',
      extensions: <ThemeExtension<dynamic>>[
        SalecThemeExtension(roleAccent: role.color, roleKey: role),
      ],
      textTheme: _textTheme(SalecTokens.textPrimary),
      appBarTheme: const AppBarTheme(
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: false,
        backgroundColor: Colors.transparent,
        foregroundColor: SalecTokens.textPrimary,
        toolbarHeight: 79,
      ),
      cardTheme: CardThemeData(
        elevation: 0,
        color: SalecTokens.surfaceCard,
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: BorderSide.none,
        ),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          minimumSize: const Size(64, 48),
          backgroundColor: SalecTokens.actionPrimary,
          foregroundColor: SalecTokens.actionOnPrimary,
          disabledBackgroundColor: SalecTokens.actionDisabledBg,
          disabledForegroundColor: SalecTokens.actionDisabledFg,
          elevation: 0,
          textStyle: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
        ),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          minimumSize: const Size(64, 48),
          backgroundColor: SalecTokens.actionPrimary,
          foregroundColor: SalecTokens.actionOnPrimary,
          disabledBackgroundColor: SalecTokens.actionDisabledBg,
          disabledForegroundColor: SalecTokens.actionDisabledFg,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          minimumSize: const Size(64, 48),
          foregroundColor: SalecTokens.actionPrimary,
          side: const BorderSide(color: SalecTokens.actionPrimary),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: SalecTokens.surfaceMuted,
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide: BorderSide.none,
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide: BorderSide.none,
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide: const BorderSide(color: SalecTokens.actionPrimary, width: 1.5),
        ),
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
        hintStyle: AppTypography.bodyMedium.copyWith(color: SalecTokens.textMuted),
        labelStyle: AppTypography.bodyMedium.copyWith(color: SalecTokens.textSecondary),
      ),
      dividerTheme: const DividerThemeData(
        color: SalecTokens.borderDefault,
        thickness: 1,
      ),
      snackBarTheme: const SnackBarThemeData(behavior: SnackBarBehavior.floating),
      drawerTheme: const DrawerThemeData(backgroundColor: SalecTokens.surfaceCanvas),
    );
  }

  static ThemeData dark({SalecRoleAccent role = SalecRoleAccent.agent}) {
    final scheme = ColorScheme.fromSeed(
      seedColor: SalecTokens.actionPrimary,
      brightness: Brightness.dark,
      primary: SalecTokens.actionPrimary,
      onPrimary: SalecTokens.actionOnPrimary,
      secondary: role.color,
      surface: const Color(0xFF1E293B),
      onSurface: SalecTokens.textInverse,
      error: SalecTokens.statusDanger,
    );

    return ThemeData(
      useMaterial3: true,
      brightness: Brightness.dark,
      colorScheme: scheme,
      scaffoldBackgroundColor: const Color(0xFF0F172A),
      fontFamily: 'Roboto',
      extensions: <ThemeExtension<dynamic>>[
        SalecThemeExtension(roleAccent: role.color, roleKey: role),
      ],
      textTheme: _textTheme(SalecTokens.textInverse),
      appBarTheme: const AppBarTheme(
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: false,
        backgroundColor: Colors.transparent,
        foregroundColor: Colors.white,
        toolbarHeight: 79,
      ),
      cardTheme: CardThemeData(
        elevation: 0,
        color: const Color(0xFF1E293B),
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      ),
      snackBarTheme: const SnackBarThemeData(behavior: SnackBarBehavior.floating),
    );
  }

  static TextTheme _textTheme(Color ink) {
    TextStyle paint(TextStyle style) => style.copyWith(color: ink);
    return TextTheme(
      displayLarge: paint(AppTypography.displayLarge),
      displayMedium: paint(AppTypography.displayMedium),
      headlineLarge: paint(AppTypography.headlineLarge),
      headlineMedium: paint(AppTypography.headlineMedium),
      headlineSmall: paint(AppTypography.headlineSmall),
      titleMedium: paint(AppTypography.titleMedium),
      bodyLarge: paint(AppTypography.bodyLarge),
      bodyMedium: paint(AppTypography.bodyMedium),
      bodySmall: paint(AppTypography.bodySmall),
      labelLarge: paint(AppTypography.labelLarge),
      labelMedium: paint(AppTypography.labelMedium),
    );
  }
}
