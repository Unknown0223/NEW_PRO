import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_exceptions.dart';
import '../../../core/api/expeditor_api.dart';
import '../../../core/auth/biometric_transaction_confirm.dart';
import '../../../core/auth/session.dart';
import '../../../core/errors/error_reporter.dart';
import '../../../core/face/face_verification_flow.dart';
import '../../../core/ui/agent_ui_extended.dart';
import '../../agent/orders/order_create_models.dart' show formatMoneySpaced;
import '../config/expeditor_config_enforcement.dart';
import '../expeditor_providers.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';
import 'expeditor_payment_edit_header.dart';
import 'tezyuk_pay_chrome.dart';

/// «To'lovni o'zgartirish» modali: summa, to'lov turi, izoh.
/// [returned] — kassir qaytargan to'lov (mijoz, zakaz, taymer, izoh).
Future<bool?> showExpeditorPaymentSheet(
  BuildContext context, {
  required int orderId,
  String? title,
  Map<String, dynamic>? returned,
}) {
  return showDialog<bool>(
    context: context,
    barrierColor: TzColors.onSurface.withValues(alpha: 0.4),
    builder: (_) => Dialog(
      backgroundColor: TzColors.surfaceLowest,
      surfaceTintColor: Colors.transparent,
      insetPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 24),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(TzRadius.lg),
        side: const BorderSide(color: TzColors.outlineVariant),
      ),
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 384),
        child: ExpeditorPaymentSheet(
          orderId: orderId,
          title: title,
          returned: returned,
        ),
      ),
    ),
  );
}

class ExpeditorPaymentSheet extends ConsumerStatefulWidget {
  final int orderId;
  final String? title;
  final Map<String, dynamic>? returned;
  const ExpeditorPaymentSheet({
    super.key,
    required this.orderId,
    this.title,
    this.returned,
  });

  @override
  ConsumerState<ExpeditorPaymentSheet> createState() =>
      _ExpeditorPaymentSheetState();
}

class _ExpeditorPaymentSheetState extends ConsumerState<ExpeditorPaymentSheet> {
  final _amount = TextEditingController();
  final _comment = TextEditingController();
  final _amounts = <String, String>{};
  String? _type;
  bool _prefilled = false;
  bool _consignment = false;
  bool _submitting = false;
  String? _error;
  Timer? _ticker;

  @override
  void initState() {
    super.initState();
    if (widget.returned != null) {
      _ticker = Timer.periodic(const Duration(seconds: 1), (_) {
        if (mounted) setState(() {});
      });
    }
  }

  @override
  void dispose() {
    _ticker?.cancel();
    _amount.dispose();
    _comment.dispose();
    super.dispose();
  }

  void _prefill(List<Map<String, dynamic>> methods) {
    if (_prefilled || methods.isEmpty) return;
    _prefilled = true;
    final keys = methods.map((m) => m['payment_type']?.toString() ?? '');
    final rType = widget.returned?['payment_type']?.toString();
    _type = rType != null && keys.contains(rType) ? rType : keys.first;
    final rAmount = (widget.returned?['amount'] as num?)?.toDouble();
    if (rAmount != null && rAmount > 0) {
      _amount.text = formatMoneySpaced(rAmount);
    }
  }

  void _selectType(String v) {
    final cur = _type;
    if (cur != null) _amounts[cur] = _amount.text;
    setState(() {
      _type = v;
      _amount.text = _amounts[v] ?? '';
    });
  }

  Future<void> _submit({double maxPayable = 0}) async {
    final slug = ref.read(sessionProvider).tenantSlug ?? '';
    if (slug.isEmpty) return;
    final cur = _type;
    if (cur != null) _amounts[cur] = _amount.text;
    final entries = <MapEntry<String, double>>[];
    for (final e in _amounts.entries) {
      final amount = parseGroupedNumber(e.value);
      if (e.key.isNotEmpty && amount > 0) entries.add(MapEntry(e.key, amount));
    }
    if (entries.isEmpty) {
      setState(
        () => _error = expeditorLabel(
          'Введите сумму оплаты',
          'To\'lov summasini kiriting',
        ),
      );
      return;
    }
    final amount = entries.fold<double>(0, (s, e) => s + e.value);
    if (maxPayable > 0 && amount > maxPayable + 0.01) {
      setState(
        () => _error = expeditorLabel(
          'Сумма превышает доступную: ${formatMoneySpaced(maxPayable)}',
          'Summa ruxsat etilgandan oshdi: ${formatMoneySpaced(maxPayable)}',
        ),
      );
      return;
    }
    setState(() {
      _submitting = true;
      _error = null;
    });
    final policy = ExpeditorConfigPolicy.fromMobileConfig(
      ref.read(sessionProvider).mobileConfig,
    );
    final confirmed = await BiometricTransactionConfirm.confirm(
      ref,
      context: context,
      required: policy.fingerprintRequired,
      reason: expeditorLabel('Подтвердите оплату', 'To\'lovni tasdiqlang'),
    );
    if (!confirmed) {
      if (mounted) setState(() => _submitting = false);
      return;
    }
    if (!mounted) return;
    if (!await FaceVerificationFlow.ensure(
      context,
      ref,
      verifyContext: 'payment_accept',
      orderId: widget.orderId,
      title: expeditorLabel(
        'Подтверждение лица при оплате',
        'To\'lovda yuzni tasdiqlash',
      ),
    )) {
      if (mounted) setState(() => _submitting = false);
      return;
    }
    final note = [
      if (_consignment) '[Консигнация]',
      _comment.text.trim(),
    ].where((e) => e.isNotEmpty).join(' ');
    try {
      final api = ref.read(expeditorApiProvider);
      for (final e in entries) {
        await api.createPayment(
          slug,
          widget.orderId,
          paymentType: e.key,
          amount: e.value,
          note: note.isEmpty ? null : note,
        );
      }
      ref.invalidate(expeditorPaymentContextProvider(widget.orderId));
      ref.invalidate(expeditorReturnedPaymentsProvider);
      if (mounted) Navigator.pop(context, true);
    } on ApiException catch (e) {
      ErrorReporter.instance?.reportCaught(
        e,
        module: ErrorModules.payments,
        code: 'ExpeditorPaymentFailed',
        message: 'Оплата (экспедитор): создание платежа не удалось',
        path: '/mobile/expeditor/payments',
        payload: {'order_id': widget.orderId},
      );
      if (mounted) {
        setState(() {
          _submitting = false;
          _error = e.message;
        });
      }
    } catch (e, st) {
      ErrorReporter.instance?.reportCaught(
        e,
        stack: st,
        module: ErrorModules.payments,
        code: 'ExpeditorPaymentUnexpected',
        message: 'Оплата (экспедитор): неожиданная ошибка',
        path: '/mobile/expeditor/payments',
        payload: {'order_id': widget.orderId},
      );
      if (mounted) {
        setState(() {
          _submitting = false;
          _error = '$e';
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final ctx = ref.watch(expeditorPaymentContextProvider(widget.orderId));
    return Padding(
      padding: const EdgeInsets.all(TzSpace.lg),
      child: ctx.when(
        loading: () => const Padding(
          padding: EdgeInsets.symmetric(vertical: 40),
          child: Center(
            child: CircularProgressIndicator(color: TzColors.primary),
          ),
        ),
        error: (e, _) => Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            _header(),
            const SizedBox(height: TzSpace.md),
            TzNoticeBox(expeditorLabel('Ошибка: $e', 'Xatolik: $e'), error: true),
          ],
        ),
        data: _form,
      ),
    );
  }

  Widget _header() => ExpeditorPaymentEditHeader(
        title: widget.title ??
            expeditorLabel('Добавить оплату', 'To\'lov qo\'shish'),
        returned: widget.returned,
        onClose: _submitting ? null : () => Navigator.pop(context),
      );

  (String, String) _methodEntry(Map<String, dynamic> m) {
    final key = m['payment_type'].toString();
    final label = expeditorPayMethodLabel(key, fallback: m['name']?.toString());
    final other = key == _type ? 0.0 : parseGroupedNumber(_amounts[key] ?? '');
    return (key, other > 0 ? '$label • ${formatMoneySpaced(other)}' : label);
  }

  Widget _form(Map<String, dynamic> data) {
    final methods = ((data['payment_methods'] as List?) ?? const [])
        .map((e) => Map<String, dynamic>.from(e as Map))
        .where((m) => (m['payment_type']?.toString() ?? '').isNotEmpty)
        .toList();
    _prefill(methods);
    final remaining = (data['remaining'] as num?)?.toDouble() ?? 0;
    final clientDebt = (data['client_debt'] as num?)?.toDouble() ?? 0;
    final pendingTotal = (data['pending_total'] as num?)?.toDouble() ?? 0;
    final maxPayable = (data['max_payable'] as num?)?.toDouble() ??
        (remaining > clientDebt ? remaining : clientDebt);
    final nothingPayable = maxPayable <= 0.01;
    final reason = widget.returned?['reason']?.toString().trim();
    final muted = TzText.bodySm.copyWith(color: TzColors.onSurfaceVariant);

    return SingleChildScrollView(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          _header(),
          const SizedBox(height: TzSpace.md),
          if (reason != null && reason.isNotEmpty) ...[
            TzNoticeBox(
              '${expeditorLabel('Комментарий кассира', 'Kassir izohi')}: $reason',
            ),
            const SizedBox(height: TzSpace.md),
          ],
          ExpeditorPaymentContextInfo(
            remaining: remaining,
            clientDebt: clientDebt,
            pendingTotal: pendingTotal,
            nothingPayable: nothingPayable,
          ),
          if (_error != null) ...[
            const SizedBox(height: TzSpace.sm),
            TzNoticeBox(_error!, error: true),
          ],
          const SizedBox(height: TzSpace.md),
          TzFieldLabel(
            '${expeditorLabel('Сумма оплаты', 'To\'lov summasi')} (${tzSomUnit()})',
          ),
          TextField(
            controller: _amount,
            keyboardType: TextInputType.number,
            textAlign: TextAlign.right,
            style: TzText.monoMd,
            inputFormatters: const [ThousandsTextInputFormatter()],
            decoration: tzInputDecoration(),
          ),
          const SizedBox(height: TzSpace.md),
          TzFieldLabel(expeditorLabel('Способ оплаты', 'To\'lov usuli')),
          if (methods.isEmpty)
            Text(
              expeditorLabel(
                'Нет доступных методов оплаты',
                'To\'lov usullari mavjud emas',
              ),
              style: muted,
            )
          else
            TzMethodGrid(
              methods: [
                for (final m in methods) _methodEntry(m),
              ],
              selected: _type,
              onSelect: _submitting ? null : _selectType,
            ),
          const SizedBox(height: TzSpace.sm),
          TzCheckRow(
            label: expeditorLabel('Консигнация', 'Konsignatsiya'),
            value: _consignment,
            onChanged:
                _submitting ? null : (v) => setState(() => _consignment = v),
          ),
          const SizedBox(height: TzSpace.sm),
          TzFieldLabel(
            expeditorLabel(
              'Комментарий курьера (необязательно)',
              'Kuryer izohi (ixtiyoriy)',
            ),
          ),
          TextField(
            controller: _comment,
            style: TzText.bodySm,
            decoration: tzInputDecoration(
              hint: expeditorLabel(
                'Например: клиент оплатил картой',
                'Masalan: mijoz karta orqali to\'ladi',
              ),
            ),
          ),
          const SizedBox(height: TzSpace.md),
          FilledButton.icon(
            style: FilledButton.styleFrom(
              minimumSize: const Size.fromHeight(44),
              textStyle: TzText.labelMd,
            ),
            onPressed: (_submitting || nothingPayable)
                ? null
                : () => _submit(maxPayable: maxPayable),
            icon: _submitting
                ? const SizedBox(
                    width: 18,
                    height: 18,
                    child: CircularProgressIndicator(
                      strokeWidth: 2,
                      color: Colors.white,
                    ),
                  )
                : const Icon(Icons.check_circle_outline, size: 18),
            label: Text(
              expeditorLabel(
                'Сохранить и отправить кассиру',
                'Saqlash va kassirga yuborish',
              ),
            ),
          ),
        ],
      ),
    );
  }
}
