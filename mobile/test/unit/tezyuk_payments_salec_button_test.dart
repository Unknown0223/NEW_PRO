import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

void main() {
  test('expeditor payments submit uses SalecButton, not TezyukColors.primary', () {
    final src = File('lib/features/expeditor/payments/expeditor_payments_page.dart')
        .readAsStringSync();
    expect(src, contains('SalecButton'));
    expect(src, isNot(contains('TezyukColors.primary')));
    expect(src, isNot(contains('ElevatedButton')));
  });
}
