import 'package:flutter/material.dart';

import 'generated/salec_tokens.dart';

class AppTypography {
  AppTypography._();

  // Display — no matching token scale step; keep mobile hero sizes.
  static const TextStyle displayLarge = TextStyle(
    fontSize: 30,
    fontWeight: FontWeight.w800,
    height: 1.2,
    letterSpacing: -0.5,
  );

  static const TextStyle displayMedium = TextStyle(
    fontSize: 26,
    fontWeight: FontWeight.w800,
    height: 1.3,
  );

  // Headlines — bridged to SalecTokens typography.scale
  static const TextStyle headlineLarge = TextStyle(
    fontSize: SalecTokens.typeTitleLg,
    fontWeight: FontWeight.w700,
    height: 1.3,
  );

  static const TextStyle headlineMedium = TextStyle(
    fontSize: SalecTokens.typeTitleMd,
    fontWeight: FontWeight.w700,
    height: 1.3,
  );

  static const TextStyle headlineSmall = TextStyle(
    fontSize: SalecTokens.typeTitleSm,
    fontWeight: FontWeight.w700,
    height: 1.4,
  );

  // Body
  static const TextStyle bodyLarge = TextStyle(
    fontSize: 17,
    fontWeight: FontWeight.w500,
    height: 1.5,
  );

  static const TextStyle bodyMedium = TextStyle(
    fontSize: 16,
    fontWeight: FontWeight.w500,
    height: 1.5,
  );

  static const TextStyle bodySmall = TextStyle(
    fontSize: SalecTokens.typeBodyMd,
    fontWeight: FontWeight.w500,
    height: 1.4,
  );

  // Label / Caption
  static const TextStyle labelLarge = TextStyle(
    fontSize: 15,
    fontWeight: FontWeight.w700,
    height: 1.4,
    letterSpacing: 0.1,
  );

  static const TextStyle labelMedium = TextStyle(
    fontSize: SalecTokens.typeBodySm,
    fontWeight: FontWeight.w600,
    height: 1.4,
    letterSpacing: 0.3,
  );

  static const TextStyle titleMedium = TextStyle(
    fontSize: 17,
    fontWeight: FontWeight.w700,
    height: 1.4,
  );

  static const TextStyle caption = TextStyle(
    fontSize: SalecTokens.typeBodySm,
    fontWeight: FontWeight.w500,
    height: 1.3,
    letterSpacing: 0.2,
  );

  static const TextStyle captionSmall = TextStyle(
    fontSize: SalecTokens.typeLabel,
    fontWeight: FontWeight.w700,
    height: 1.25,
    letterSpacing: 0.1,
  );
}
