import 'package:flutter_test/flutter_test.dart';
import 'package:salesdoc_mobile/core/theme/app_typography.dart';
import 'package:salesdoc_mobile/core/theme/generated/salec_tokens.dart';

void main() {
  test('AppTypography maps clear roles onto SalecTokens type scale', () {
    expect(AppTypography.headlineLarge.fontSize, SalecTokens.typeTitleLg);
    expect(AppTypography.headlineMedium.fontSize, SalecTokens.typeTitleMd);
    expect(AppTypography.headlineSmall.fontSize, SalecTokens.typeTitleSm);
    expect(AppTypography.bodySmall.fontSize, SalecTokens.typeBodyMd);
    expect(AppTypography.labelMedium.fontSize, SalecTokens.typeBodySm);
    expect(AppTypography.caption.fontSize, SalecTokens.typeBodySm);
    expect(AppTypography.captionSmall.fontSize, SalecTokens.typeLabel);
  });
}
