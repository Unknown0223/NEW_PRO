import 'package:flutter_test/flutter_test.dart';
import 'package:salesdoc_mobile/features/expeditor/expeditor_status_labels.dart';
import 'package:salesdoc_mobile/features/expeditor/home/expeditor_home_model.dart';
import 'package:salesdoc_mobile/features/expeditor/shared/tezyuk_expeditor_chrome.dart';
import 'package:salesdoc_mobile/features/expeditor/visits/expeditor_visits_tezyuk_filter.dart';

void main() {
  tearDown(() => setExpeditorUiLocale('ru'));

  test('Russian selection keeps Russian expeditor labels', () {
    setExpeditorUiLocale('ru');
    expect(expeditorLabel('Должники', 'Qarzdorlar'), 'Должники');
  });

  test('Uzbek selection uses Uzbek expeditor labels', () {
    setExpeditorUiLocale('uz');
    expect(expeditorLabel('Должники', 'Qarzdorlar'), 'Qarzdorlar');
  });

  test('unknown locale falls back to Russian', () {
    setExpeditorUiLocale('en');
    expect(expeditorLabel('Настройки', 'Sozlamalar'), 'Настройки');
  });

  test('Russian selection keeps Russian order status labels', () {
    setExpeditorUiLocale('ru');
    expect(expeditorStatusLabel('delivered'), 'Доставлено');
    expect(expeditorPaymentWorkflowLabel('pending_confirmation'), 'Ожидает подтверждения');
  });

  test('Uzbek selection uses Uzbek order status labels', () {
    setExpeditorUiLocale('uz');
    expect(expeditorStatusLabel('delivered'), 'Yetkazildi');
    expect(expeditorPaymentWorkflowLabel('pending_confirmation'), 'Tasdiqlanmoqda');
  });

  test('home shipment labels follow selected locale', () {
    setExpeditorUiLocale('ru');
    expect(
      mapShipmentLines([
        {'type': 'delivered', 'sum': 1, 'qty': 1},
      ]).single.label,
      'Доставлено',
    );
    setExpeditorUiLocale('uz');
    expect(
      mapShipmentLines([
        {'type': 'delivered', 'sum': 1, 'qty': 1},
      ]).single.label,
      'Yetkazildi',
    );
  });

  test('TezYuk visit chips follow selected locale', () {
    setExpeditorUiLocale('ru');
    expect(tezyukVisitChipLabels.first, 'Все');
    setExpeditorUiLocale('uz');
    expect(tezyukVisitChipLabels.first, 'Hammasi');
  });
}
