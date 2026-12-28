import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_exceptions.dart';
import '../../../core/api/expeditor_api.dart';
import '../../../core/auth/biometric_transaction_confirm.dart';
import '../../../core/auth/session.dart';
import '../config/expeditor_config_enforcement.dart';
import '../expeditor_providers.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import 'tezyuk_return_confirm.dart';
import 'tezyuk_return_form.pure.dart';
import 'tezyuk_return_kind.dart';
import 'tezyuk_return_tokens.dart';

Future<bool> submitTezyukReturn({
  required WidgetRef ref,
  required BuildContext context,
  required TezyukReturnKind kind,
  required int orderId,
  required String clientName,
  required String orderNo,
  required ReturnCatalog cat,
  required Map<int, double> saleQtyIn,
  required Map<int, double> saleCash,
  required Map<int, double> bonusQty,
  required Map<int, double> bonusCashMap,
  required Map<int, int> peresort,
  required Map<int, String> peresortName,
  required String reason,
  required String note,
  required double saleSum,
  required int pct,
  required double skidka,
  required double bonusCash,
  required double debt,
  required double grand,
  required void Function(String msg, {Color color}) toast,
  void Function(int productId, bool sale)? onUndoPeresort,
}) async {
  final saleQty = Map<int, double>.from(saleQtyIn);
  for (final p in cat.sale) {
    final id = p['product_id'] as int;
    final price = (p['price'] as num?)?.toDouble() ?? 0;
    final max = (p['max_qty'] as num?)?.toDouble() ?? 0;
    final cash = saleCash[id] ?? 0;
    final extra = qtyFromMoney(cash, price, max);
    if (kind != TezyukReturnKind.toliq &&
        price > 0 &&
        cash - extra * price > 0.5) {
      toast(
        expeditorLabel(
          'Сумма должна соответствовать целому количеству шт',
          'Summa butun donaga to\'g\'ri kelishi kerak',
        ),
      );
      return false;
    }
    saleQty[id] = saleSubmitPaidQty(
      qty: saleQty[id] ?? 0,
      cash: cash,
      price: price,
      maxQty: max,
      full: kind == TezyukReturnKind.toliq,
    );
  }
  final bonusQtyOut = Map<int, double>.from(bonusQty);
  final bonusCashOut = Map<int, double>.from(bonusCashMap);
  if (kind == TezyukReturnKind.toliq) {
    for (final p in cat.bonus) {
      final id = p['product_id'] as int;
      bonusQtyOut[id] = fullReturnSubmitBonusQty(
        (p['max_qty'] as num?)?.toDouble() ?? 0,
      );
      bonusCashOut[id] = 0;
    }
  }
  var lines = buildTezyukReturnLines(
    saleQty: saleQty,
    bonusQty: bonusQtyOut,
    bonusCash: bonusCashOut,
    peresort: peresort,
  );
  if (lines.isEmpty) {
    toast(expeditorLabel('Укажите количество', 'Miqdorni kiriting'));
    return false;
  }
  if (reason.isEmpty) {
    toast(expeditorLabel('Выберите причину', 'Sababni tanlang'));
    return false;
  }
  final ok = await showTezyukReturnConfirm(
    context: context,
    kind: kind,
    clientName: clientName,
    orderNo: orderNo,
    saleRows: returnReviewRows(
      products: cat.sale,
      qty: saleQtyIn,
      cash: saleCash,
      peresortName: peresortName,
    ),
    bonusRows: returnReviewRows(
      products: cat.bonus,
      qty: bonusQty,
      cash: bonusCashMap,
      peresortName: peresortName,
      includeZero: cat.bonus.isNotEmpty,
    ),
    saleSum: saleSum,
    skidkaPct: pct,
    skidka: skidka,
    bonusCash: bonusCash,
    debt: kind == TezyukReturnKind.toliq ? 0 : debt,
    grand: grand,
    onUndoPeresort: onUndoPeresort,
  );
  if (!ok || !context.mounted) return false;
  lines = buildTezyukReturnLines(
    saleQty: saleQty,
    bonusQty: bonusQtyOut,
    bonusCash: bonusCashOut,
    peresort: peresort,
  );
  final policy = ExpeditorConfigPolicy.fromMobileConfig(
    ref.read(sessionProvider).mobileConfig,
  );
  final face = await BiometricTransactionConfirm.confirm(
    ref,
    context: context,
    required: policy.fingerprintRequired,
    reason: expeditorLabel('Подтвердить Face ID', 'Face ID bilan tasdiqlash'),
  );
  if (!face) return false;
  final slug = ref.read(sessionProvider).tenantSlug ?? '';
  if (slug.isEmpty) return false;
  try {
    await ref.read(expeditorApiProvider).createReturnByOrder(
          slug,
          orderId,
          lines: lines,
          reason: reason,
          note: note.trim().isEmpty ? null : note.trim(),
        );
    ref.invalidate(expeditorReturnCompositionProvider(orderId));
    ref.invalidate(expeditorMyReturnsProvider);
    ref.invalidate(expeditorReturnByOrderOrdersProvider);
    toast(
      expeditorLabel('Возврат оформлен', 'Qaytarish rasmiylashtirildi'),
      color: TezyukReturnTokens.primary,
    );
    return true;
  } on ApiException catch (e) {
    toast(e.message, color: TezyukReturnTokens.error);
    return false;
  }
}
