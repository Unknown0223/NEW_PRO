import 'package:flutter_test/flutter_test.dart';
import 'package:salesdoc_mobile/features/expeditor/visits/expeditor_unfinished_labels.pure.dart';

void main() {
  test('unfinishedStatusLabel uzbek picking and delivering', () {
    expect(unfinishedStatusLabel('picking', uz: true), 'Yig\'ilmoqda');
    expect(unfinishedStatusLabel('delivering', uz: true), 'Yetkazilmoqda');
    expect(unfinishedStatusLabel('picking', uz: false), 'Сборка');
  });

  test('unfinishedWhenLabel uses yesterday and date', () {
    final today = DateTime(2026, 11, 23);
    expect(
      unfinishedWhenLabel('2026-11-22T10:00:00.000Z', today: today, uz: true),
      'Kecha (22.11)',
    );
    expect(
      unfinishedWhenLabel('2026-11-21T10:00:00.000Z', today: today, uz: true),
      '21.11',
    );
  });
}
