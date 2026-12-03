import 'package:flutter/material.dart';

import 'generated/salec_tokens.dart';

/// TezYuk cover / role accent palette.
///
/// [primary] is the **cover accent** ([SalecTokens.roleTezyukCover]), not the
/// global action primary. Prefer [SalecTokens.actionPrimary] for shared actions.
abstract final class TezyukColors {
  static const Color primary = SalecTokens.roleTezyukCover;
  /// Soft cover wash (not expeditor role accent).
  static const Color primaryContainer = Color(0xFFD8F3E5);
  static const Color onPrimary = SalecTokens.actionOnPrimary;
  static const Color secondary = SalecTokens.actionPrimary;
  static const Color secondaryContainer = SalecTokens.actionPrimarySoft;
  static const Color onSecondary = SalecTokens.actionOnPrimary;
  static const Color background = SalecTokens.surfaceCanvas;
  static const Color surface = SalecTokens.surfaceCanvas;
  static const Color surfaceBright = SalecTokens.surfaceCard;
  static const Color surfaceContainerLow = SalecTokens.surfaceMuted;
  static const Color surfaceContainer = SalecTokens.surfaceCanvas;
  static const Color surfaceContainerHigh = SalecTokens.borderDefault;
  static const Color onBackground = SalecTokens.textPrimary;
  static const Color onSurface = SalecTokens.textPrimary;
  static const Color onSurfaceVariant = SalecTokens.textSecondary;
  /// Slate outline — matches classic themeDecor muted until a top-level token lands.
  static const Color outline = Color(0xFF64748B);
  static const Color outlineVariant = SalecTokens.borderStrong;
  static const Color error = SalecTokens.statusDanger;
  static const Color errorContainer = Color(0xFFFEE2E2);
  static const Color warning = SalecTokens.statusWarning;
  static const Color warningContainer = Color(0xFFFFF7ED);
  static const Color onWarningContainer = Color(0xFF78350F);
  static const Color success = SalecTokens.statusSuccess;
  static const Color successContainer = Color(0xFFEAFBEF);
  static const Color onSuccessContainer = Color(0xFF064E3B);
}
