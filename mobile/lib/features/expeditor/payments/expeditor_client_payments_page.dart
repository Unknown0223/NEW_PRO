import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_exceptions.dart';
import '../../../core/api/expeditor_api.dart';
import '../../../core/auth/biometric_transaction_confirm.dart';
import '../../../core/auth/session.dart';
import '../../../core/face/face_verification_flow.dart';
import '../../../core/ui/agent_ui_extended.dart';
import '../../agent/orders/order_create_models.dart' show formatMoneySpaced;
import '../config/expeditor_config_enforcement.dart';
import '../expeditor_providers.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';
import 'expeditor_returned_payments_banner.dart';
import 'tezyuk_pay_chrome.dart';

/// «Qarzga to'lov qabul qilish» — vizitdagi mijoz: zakaz yoki umumiy balans.
class ExpeditorClientPaymentsPage extends ConsumerStatefulWidget {
  final int clientId;
  const ExpeditorClientPaymentsPage({super.key, required this.clientId});

  @override
  ConsumerState<ExpeditorClientPaymentsPage> createState() =>
      _ExpeditorClientPaymentsPageState();
}

class _ExpeditorClientPaymentsPageState
    extends ConsumerState<ExpeditorClientPaymentsPage> {
  final _amountCtrl = TextEditingController();
  String? _paymentType;
  int? _orderId;
  bool _submitting = false;
  String? _error;

  @override
  void dispose() {
    _amountCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit(double maxPayable) async {
    final slug = ref.read(sessionProvider).tenantSlug ?? '';
    if (slug.isEmpty) return;
    final amount = parseGroupedNumber(_amountCtrl.text);
    final pt = _paymentType;
    if (amount <= 0 || pt == null || pt.isEmpty) {
      setState(
        () => _error = expeditorLabel(
          'Сумма и способ оплаты обязательны',
          'Summa va to\'lov usuli majburiy',
        ),
      );
      return;
    }
    if (amount > maxPayable + 0.01) {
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
      clientId: widget.clientId,
      title: expeditorLabel(
        'Подтверждение лица при оплате',
        'To\'lovda yuzni tasdiqlash',
      ),
    )) {
      if (mounted) setState(() => _submitting = false);
      return;
    }
    try {
      await ref.read(expeditorApiProvider).createClientPayment(
            slug,
            widget.clientId,
            paymentType: pt,
            amount: amount,
            orderId: _orderId,
          );
      ref.invalidate(expeditorClientPaymentContextProvider(widget.clientId));
      ref.invalidate(expeditorClientDetailProvider(widget.clientId));
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              expeditorLabel(
                'Оплата отправлена. Ожидает подтверждения кассой',
                'To\'lov yuborildi. Kassa tasdig\'ini kutmoqda',
              ),
            ),
            backgroundColor: TzColors.warning,
          ),
        );
      }
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } catch (e) {
      if (mounted) setState(() => _error = '$e');
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final session = ref.watch(sessionProvider);
    final policy = ExpeditorConfigPolicy.fromMobileConfig(session.mobileConfig);
    final title =
        expeditorLabel('Приём оплаты в долг', 'Qarzga to\'lov qabul qilish');
    if (!policy.paymentsEnabled) {
      return Scaffold(
        backgroundColor: TzColors.background,
        appBar: tzPayAppBar(leading: const TzBackSquare(), title: title),
        body: Center(child: Text(policy.blockPaymentMessage())),
      );
    }
    final ctxAsync =
        ref.watch(expeditorClientPaymentContextProvider(widget.clientId));
    final name = ctxAsync.valueOrNull?['client_name']?.toString() ?? '';
    return Scaffold(
      backgroundColor: TzColors.background,
      appBar: tzPayAppBar(
        leading: const TzBackSquare(),
        title: title,
        subtitle: name.isEmpty
            ? null
            : Text(
                name,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style:
                    TzText.labelSm.copyWith(color: TzColors.onSurfaceVariant),
              ),
      ),
      body: ctxAsync.when(
        loading: () => const Center(
          child: CircularProgressIndicator(color: TzColors.primary),
        ),
        error: (e, _) => Center(
          child: Text(expeditorLabel('Ошибка: $e', 'Xatolik: $e')),
        ),
        data: _body,
      ),
    );
  }

  Widget _body(Map<String, dynamic> ctx) {
    final methods = ((ctx['payment_methods'] as List?) ?? const [])
        .map((e) => Map<String, dynamic>.from(e as Map))
        .where((m) => (m['payment_type']?.toString() ?? '').isNotEmpty)
        .toList();
    final orders = ((ctx['unpaid_orders'] as List?) ?? const [])
        .map((e) => Map<String, dynamic>.from(e as Map))
        .toList();
    final clientDebt = (ctx['client_debt'] as num?)?.toDouble() ?? 0;
    final pending = (ctx['pending_total'] as num?)?.toDouble() ?? 0;
    final maxClient = (ctx['max_payable'] as num?)?.toDouble() ?? 0;
    Map<String, dynamic>? selected;
    for (final o in orders) {
      if ((o['order_id'] as num?)?.toInt() == _orderId) selected = o;
    }
    final outstanding = (selected?['outstanding'] as num?)?.toDouble();
    final maxPayable = outstanding ?? maxClient;
    final base = outstanding ?? clientDebt;
    if (_paymentType == null && methods.isNotEmpty) {
      _paymentType = methods.first['payment_type']?.toString();
    }
    final entered = parseGroupedNumber(_amountCtrl.text);
    final after = (base - entered) < 0 ? 0.0 : base - entered;

    return ListView(
      padding: const EdgeInsets.fromLTRB(
        TzSpace.page,
        TzSpace.lg,
        TzSpace.page,
        TzSpace.xl,
      ),
      children: [
        const ExpeditorReturnedPaymentsBanner(),
        Container(
          padding: const EdgeInsets.all(TzSpace.lg),
          decoration: tzCard(),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                '${expeditorLabel('Долг клиента', 'Mijoz qarzi')}: ${tzSom(clientDebt)}',
                style: TzText.bodySm.copyWith(color: TzColors.onSurfaceVariant),
              ),
              if (pending > 0)
                Text(
                  '${expeditorLabel('Ожидает подтверждения', 'Tasdiqlash kutilmoqda')}: ${tzSom(pending)}',
                  style: TzText.bodySm.copyWith(color: TzColors.warning),
                ),
              const SizedBox(height: TzSpace.md),
              TzFieldLabel(expeditorLabel('Заказ', 'Zakaz')),
              DropdownButtonFormField<int?>(
                initialValue: _orderId,
                isExpanded: true,
                decoration: tzInputDecoration(),
                style: TzText.monoSm,
                items: [
                  DropdownMenuItem<int?>(
                    value: null,
                    child: Text(
                      expeditorLabel('На общий баланс', 'Umumiy balansga'),
                      style: TzText.bodySm,
                    ),
                  ),
                  for (final o in orders) _orderItem(o),
                ],
                onChanged: _submitting
                    ? null
                    : (id) => setState(() {
                          _orderId = id;
                          final o = orders.where(
                            (e) => (e['order_id'] as num?)?.toInt() == id,
                          );
                          final v = o.isEmpty
                              ? maxClient
                              : (o.first['outstanding'] as num?)?.toDouble() ??
                                  0;
                          _amountCtrl.text = v > 0 ? formatMoneySpaced(v) : '';
                        }),
              ),
              const SizedBox(height: TzSpace.md),
              TzFieldLabel(
                '${expeditorLabel('Сумма оплаты', 'To\'lov summasi')} (${tzSomUnit()})',
                trailing: GestureDetector(
                  onTap: _submitting || maxPayable <= 0
                      ? null
                      : () => setState(
                            () => _amountCtrl.text =
                                formatMoneySpaced(maxPayable),
                          ),
                  child: Text(
                    expeditorLabel('Закрыть всё', 'Hammasini yopish'),
                    style: TzText.labelSm.copyWith(color: TzColors.primary),
                  ),
                ),
              ),
              TextField(
                controller: _amountCtrl,
                keyboardType: TextInputType.number,
                style: TzText.monoMd,
                inputFormatters: const [ThousandsTextInputFormatter()],
                decoration: tzInputDecoration(),
                onChanged: (_) => setState(() {}),
              ),
              const SizedBox(height: TzSpace.md),
              TzFieldLabel(expeditorLabel('Способ оплаты', 'To\'lov usuli')),
              TzMethodGrid(
                methods: [
                  for (final m in methods)
                    (
                      m['payment_type'].toString(),
                      expeditorPayMethodLabel(
                        m['payment_type']?.toString(),
                        fallback: m['name']?.toString(),
                      ),
                    ),
                ],
                selected: _paymentType,
                onSelect: _submitting
                    ? null
                    : (v) => setState(() => _paymentType = v),
              ),
              const SizedBox(height: TzSpace.md),
              TzSummaryRow(
                label: expeditorLabel(
                  'Остаток после оплаты:',
                  'To\'lovdan keyingi qoldiq:',
                ),
                value: tzSom(after),
              ),
              if (_error != null) ...[
                const SizedBox(height: TzSpace.md),
                TzNoticeBox(_error!, error: true),
              ],
              const SizedBox(height: TzSpace.md),
              FilledButton(
                style: FilledButton.styleFrom(
                  minimumSize: const Size.fromHeight(48),
                ),
                onPressed: _submitting || maxPayable <= 0.01
                    ? null
                    : () => _submit(maxPayable),
                child: _submitting
                    ? const SizedBox(
                        width: 18,
                        height: 18,
                        child: CircularProgressIndicator(
                          strokeWidth: 2,
                          color: Colors.white,
                        ),
                      )
                    : Text(
                        expeditorLabel(
                          'Подтвердить оплату',
                          'To\'lovni tasdiqlash',
                        ),
                      ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  DropdownMenuItem<int?> _orderItem(Map<String, dynamic> o) {
    final id = (o['order_id'] as num?)?.toInt() ?? 0;
    final outstanding = (o['outstanding'] as num?)?.toDouble() ?? 0;
    final consign = o['is_consignment'] == true;
    final parts = [
      '#${o['number'] ?? id}',
      tzSom(outstanding),
      if (consign) expeditorLabel('Консигнация', 'Konsignatsiya'),
    ];
    return DropdownMenuItem<int?>(
      value: id,
      child: Text(
        parts.join(' • '),
        maxLines: 1,
        overflow: TextOverflow.ellipsis,
        style: TzText.monoSm,
      ),
    );
  }
}
