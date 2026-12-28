import 'package:flutter/material.dart';

import '../../../core/config/app_product.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/generated/salec_tokens.dart';
import '../../../core/theme/tezyuk_colors.dart';
import 'tezyuk_stitch.dart';

/// Stitch card border — [SalecTokens.borderDefault] via Tezyuk surface high.
const Color tezyukExpeditorCardBorder = TezyukColors.surfaceContainerHigh;

Color expeditorPageBackground() =>
    useTezyukExpeditorUi ? TzColors.background : AppColors.background;

/// Cover / role accent for Tezyuk chrome — never [SalecTokens.actionPrimary].
Color expeditorChromeAccent() =>
    useTezyukExpeditorUi ? SalecTokens.roleTezyukCover : AppColors.expeditorAccent;

Color expeditorChromeSurface() =>
    useTezyukExpeditorUi ? TezyukColors.surfaceBright : AppColors.surface;

BoxDecoration expeditorListCardDecoration({double radius = 14}) {
  if (useTezyukExpeditorUi) {
    return BoxDecoration(
      color: TezyukColors.surfaceBright,
      borderRadius: BorderRadius.circular(radius),
      border: Border.all(color: tezyukExpeditorCardBorder),
    );
  }
  return BoxDecoration(
    color: AppColors.surface,
    borderRadius: BorderRadius.circular(radius),
  );
}

String _expeditorUiLocale = 'ru';

void setExpeditorUiLocale(String locale) {
  _expeditorUiLocale = locale.trim().toLowerCase() == 'uz' ? 'uz' : 'ru';
}

String expeditorUiLocale() => _expeditorUiLocale;

String expeditorLabel(String ru, String uz) =>
    _expeditorUiLocale == 'uz' ? uz : ru;