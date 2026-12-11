import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:salesdoc_mobile/core/theme/generated/salec_tokens.dart';
import 'package:salesdoc_mobile/core/theme/tezyuk_colors.dart';

void main() {
  test('TezyukColors.primary stays cover accent alias', () {
    expect(TezyukColors.primary, SalecTokens.roleTezyukCover);
    expect(TezyukColors.primary, isNot(SalecTokens.actionPrimary));
  });

  test('cover chrome chips/steps/cards/spinners use SalecTokens.roleTezyukCover', () {
    const paths = <String>[
      'lib/features/expeditor/shared/tezyuk_filter_chips.dart',
      'lib/features/expeditor/visits/tezyuk_client_steps.dart',
      'lib/features/expeditor/visits/expeditor_visit_cards.dart',
      'lib/features/expeditor/visits/expeditor_visits_tezyuk.dart',
      'lib/features/expeditor/queue/expeditor_delivery_queue_page.dart',
      'lib/features/expeditor/shared/tezyuk_expeditor_chrome.dart',
    ];
    for (final path in paths) {
      final src = File(path).readAsStringSync();
      expect(
        src,
        contains('SalecTokens.roleTezyukCover'),
        reason: '$path must reference cover role token',
      );
      expect(
        src,
        isNot(contains('TezyukColors.primary')),
        reason: '$path should use SalecTokens.roleTezyukCover, not TezyukColors.primary',
      );
    }
  });
}
