import 'package:flutter/material.dart';

/// Stitch «TezYuk Ekspeditor» dizayn tizimi — ranglar 1:1.
abstract final class TzColors {
  static const Color primary = Color(0xFF0A6B3D);
  static const Color onPrimary = Color(0xFFFFFFFF);
  static const Color primaryContainer = Color(0xFF0E8A4F);
  static const Color onPrimaryContainer = Color(0xFF090909);
  static const Color secondary = Color(0xFF077470);
  static const Color onSecondary = Color(0xFFFFFFFF);
  static const Color secondaryContainer = Color(0xFFE8F6F5);
  static const Color onSecondaryContainer = Color(0xFF064C4C);
  static const Color tertiary = Color(0xFFB45309);
  static const Color tertiaryContainer = Color(0xFFFEF9C3);
  static const Color onTertiaryContainer = Color(0xFF854D0E);
  static const Color error = Color(0xFFBA1A1A);
  static const Color onError = Color(0xFFFFFFFF);
  static const Color errorContainer = Color(0xFFFEE2E2);
  static const Color onErrorContainer = Color(0xFF991B1B);
  static const Color success = Color(0xFF0F6B46);
  static const Color successContainer = Color(0xFFEAFBEF);
  static const Color onSuccessContainer = Color(0xFF064E3B);
  static const Color warning = Color(0xFFB45309);
  static const Color warningContainer = Color(0xFFFFF7ED);
  static const Color onWarningContainer = Color(0xFF78350F);
  static const Color background = Color(0xFFEDF3F7);
  static const Color onSurface = Color(0xFF13202B);
  static const Color onSurfaceVariant = Color(0xFF475569);
  static const Color surfaceDim = Color(0xFFDCE4EA);
  static const Color surfaceLowest = Color(0xFFFFFFFF);
  static const Color surfaceLow = Color(0xFFF3F6F9);
  static const Color surfaceContainer = Color(0xFFEDF2F6);
  static const Color surfaceHigh = Color(0xFFE2E8F0);
  static const Color surfaceHighest = Color(0xFFCBD5E1);
  static const Color outline = Color(0xFF64748B);
  static const Color outlineVariant = Color(0xFFCBD5E1);
  static const Color cardBorder = Color(0xFFE2E8F0);
  static const Color inverseSurface = Color(0xFF1A232C);
  static const Color inverseOnSurface = Color(0xFFF1F5F9);
  static const Color inversePrimary = Color(0xFF86EFAC);
}

abstract final class TzRadius {
  static const double sm = 6;
  static const double md = 12;
  static const double lg = 16;
  static const double xl = 24;
  static const double full = 9999;
}

abstract final class TzSpace {
  static const double xs = 4;
  static const double sm = 8;
  static const double md = 12;
  static const double lg = 16;
  static const double xl = 24;
  static const double section = 32;
  static const double page = 16;
}

abstract final class TzFonts {
  static const String display = 'SpaceGrotesk';
  static const String body = 'Geist';
  static const String mono = 'SpaceMono';
}

TextStyle _tz(
  String family,
  double size,
  int weight,
  double lineHeight, [
  double letterSpacing = 0,
]) =>
    TextStyle(
      fontFamily: family,
      fontSize: size,
      fontWeight: FontWeight.values[(weight ~/ 100) - 1],
      fontVariations: [FontVariation.weight(weight.toDouble())],
      height: lineHeight / size,
      letterSpacing: letterSpacing,
      color: TzColors.onSurface,
    );

/// Stitch tipografiyasi: Space Grotesk / Geist / Space Mono.
abstract final class TzText {
  static final TextStyle displayLg = _tz(TzFonts.display, 30, 700, 34, -0.5);
  static final TextStyle headlineLg = _tz(TzFonts.display, 24, 700, 30, -0.25);
  static final TextStyle headlineMd = _tz(TzFonts.display, 20, 600, 26, -0.2);
  static final TextStyle titleLg = _tz(TzFonts.body, 18, 600, 24, -0.1);
  static final TextStyle titleMd = _tz(TzFonts.body, 16, 600, 22);
  static final TextStyle bodyLg = _tz(TzFonts.body, 15, 400, 22);
  static final TextStyle bodyMd = _tz(TzFonts.body, 14, 400, 20);
  static final TextStyle bodySm = _tz(TzFonts.body, 12, 400, 16, 0.1);
  static final TextStyle labelLg = _tz(TzFonts.body, 14, 600, 20, 0.1);
  static final TextStyle labelMd = _tz(TzFonts.body, 12, 600, 16, 0.2);
  static final TextStyle labelSm = _tz(TzFonts.body, 11, 500, 14, 0.3);
  static final TextStyle monoMd = _tz(TzFonts.mono, 14, 700, 20).copyWith(
    fontFeatures: const [FontFeature.tabularFigures()],
  );
  static final TextStyle monoSm = _tz(TzFonts.mono, 12, 400, 16).copyWith(
    fontFeatures: const [FontFeature.tabularFigures()],
  );
}

/// Oq kartochka + 1px `#E2E8F0` chegara, 16px radius.
BoxDecoration tzCard({double radius = TzRadius.lg, Color? color}) =>
    BoxDecoration(
      color: color ?? TzColors.surfaceLowest,
      borderRadius: BorderRadius.circular(radius),
      border: Border.all(color: TzColors.cardBorder),
    );

/// Holat nishoni (pill) uchun bezak.
BoxDecoration tzPill(Color background) => BoxDecoration(
      color: background,
      borderRadius: BorderRadius.circular(TzRadius.full),
    );

ThemeData buildExpeditorStitchTheme(ThemeData base) {
  final scheme = base.colorScheme.copyWith(
    primary: TzColors.primary,
    onPrimary: TzColors.onPrimary,
    primaryContainer: TzColors.primaryContainer,
    onPrimaryContainer: TzColors.onPrimaryContainer,
    secondary: TzColors.secondary,
    onSecondary: TzColors.onSecondary,
    secondaryContainer: TzColors.secondaryContainer,
    onSecondaryContainer: TzColors.onSecondaryContainer,
    tertiary: TzColors.tertiary,
    tertiaryContainer: TzColors.tertiaryContainer,
    onTertiaryContainer: TzColors.onTertiaryContainer,
    error: TzColors.error,
    onError: TzColors.onError,
    errorContainer: TzColors.errorContainer,
    onErrorContainer: TzColors.onErrorContainer,
    surface: TzColors.surfaceLowest,
    onSurface: TzColors.onSurface,
    onSurfaceVariant: TzColors.onSurfaceVariant,
    surfaceContainerLowest: TzColors.surfaceLowest,
    surfaceContainerLow: TzColors.surfaceLow,
    surfaceContainer: TzColors.surfaceContainer,
    surfaceContainerHigh: TzColors.surfaceHigh,
    surfaceContainerHighest: TzColors.surfaceHighest,
    outline: TzColors.outline,
    outlineVariant: TzColors.outlineVariant,
    inverseSurface: TzColors.inverseSurface,
    onInverseSurface: TzColors.inverseOnSurface,
    inversePrimary: TzColors.inversePrimary,
  );
  final buttonShape =
      RoundedRectangleBorder(borderRadius: BorderRadius.circular(TzRadius.md));
  return base.copyWith(
    colorScheme: scheme,
    scaffoldBackgroundColor: TzColors.background,
    dividerColor: TzColors.cardBorder,
    textTheme: base.textTheme.apply(fontFamily: TzFonts.body),
    appBarTheme: base.appBarTheme.copyWith(
      backgroundColor: TzColors.background,
      foregroundColor: TzColors.onSurface,
      surfaceTintColor: Colors.transparent,
      titleTextStyle: TzText.titleLg,
    ),
    cardTheme: base.cardTheme.copyWith(
      color: TzColors.surfaceLowest,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(TzRadius.lg),
        side: const BorderSide(color: TzColors.cardBorder),
      ),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        backgroundColor: TzColors.primary,
        foregroundColor: TzColors.onPrimary,
        minimumSize: const Size(48, 48),
        textStyle: TzText.labelLg,
        shape: buttonShape,
      ),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: TzColors.primary,
        foregroundColor: TzColors.onPrimary,
        minimumSize: const Size(48, 48),
        elevation: 0,
        textStyle: TzText.labelLg,
        shape: buttonShape,
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: TzColors.primary,
        minimumSize: const Size(48, 48),
        side: const BorderSide(color: TzColors.outlineVariant),
        textStyle: TzText.labelLg,
        shape: buttonShape,
      ),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(
        foregroundColor: TzColors.primary,
        textStyle: TzText.labelLg,
      ),
    ),
    floatingActionButtonTheme: const FloatingActionButtonThemeData(
      backgroundColor: TzColors.primary,
      foregroundColor: TzColors.onPrimary,
    ),
    chipTheme: base.chipTheme.copyWith(
      backgroundColor: TzColors.surfaceLowest,
      selectedColor: TzColors.primary,
      side: const BorderSide(color: TzColors.cardBorder),
      labelStyle: TzText.labelMd,
    ),
    inputDecorationTheme: base.inputDecorationTheme.copyWith(
      filled: true,
      fillColor: TzColors.surfaceLowest,
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(TzRadius.md),
        borderSide: const BorderSide(color: TzColors.outlineVariant),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(TzRadius.md),
        borderSide: const BorderSide(color: TzColors.outlineVariant),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(TzRadius.md),
        borderSide: const BorderSide(color: TzColors.primary, width: 1.5),
      ),
    ),
    bottomNavigationBarTheme: base.bottomNavigationBarTheme.copyWith(
      backgroundColor: TzColors.surfaceLowest,
      selectedItemColor: TzColors.primary,
      unselectedItemColor: TzColors.onSurfaceVariant,
    ),
    navigationBarTheme: base.navigationBarTheme.copyWith(
      backgroundColor: TzColors.surfaceLowest,
      indicatorColor: TzColors.successContainer,
    ),
  );
}
