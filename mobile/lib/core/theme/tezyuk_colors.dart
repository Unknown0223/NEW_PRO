import 'package:flutter/material.dart';

import 'generated/salec_tokens.dart';

/// TezYuk cover / role accent palette.
///
/// [primary] is the **cover accent** ([SalecTokens.roleTezyukCover]), not the
/// global action primary. Prefer [SalecTokens.actionPrimary] for shared actions.
abstract final class TezyukColors {
  static const Color primary = SalecTokens.roleTezyukCover;
  /// Soft wash — bridged to [SalecTokens.softPrimaryMax] (was #D8F3E5).
  static const Color primaryContainer = SalecTokens.softPrimaryMax;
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
  /// Slate outline bridged to secondary text (classic decor muted was #64748B).
  static const Color outline = SalecTokens.textSecondary;
  static const Color outlineVariant = SalecTokens.borderStrong;
  static const Color error = SalecTokens.statusDanger;
  /// Soft status washes — bridged to [SalecTokens] soft status.
  static const Color errorContainer = SalecTokens.softDanger;
  static const Color warning = SalecTokens.statusWarning;
  static const Color warningContainer = SalecTokens.softWarning;
  static const Color onWarningContainer = SalecTokens.softOnWarning;
  static const Color success = SalecTokens.statusSuccess;
  static const Color successContainer = SalecTokens.softSuccess;
  static const Color onSuccessContainer = SalecTokens.softOnSuccess;
}
