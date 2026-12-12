import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_exceptions.dart';
import '../../../core/api/expeditor_api.dart';
import '../../../core/auth/biometric_transaction_confirm.dart';
import '../../../core/auth/session.dart';
import '../../../core/face/face_verification_flow.dart';
import '../../../core/navigation/pop_or_go_home.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/ui/agent_ui_extended.dart';
import '../../agent/orders/order_create_models.dart' show formatMoneySpaced;
import '../config/expeditor_config_enforcement.dart';
import '../expeditor_providers.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import 'expeditor_returned_payments_banner.dart';

/// Vizit boshlangan mijoz: yopilmagan zakazlar + umumiy to'lov.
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
      setState(() => _error = 'Сумма и способ оплаты обязательны');
      return;
    }
    if (amount > maxPayable + 0.01) {
      setState(
        () => _error =
            'Сумма превышает доступную: ${formatMoneySpaced(maxPayable)}',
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
      reason: 'Подтвердите оплату',
    );
    if (!confirmed) {
      if (mounted) setState(() => _submitting = false);
      return;
    }
    if (!await FaceVerificationFlow.ensure(
      context,
      ref,
      verifyContext: 'payment_accept',
      clientId: widget.clientId,
      title: 'Подтверждение лица при оплате',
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
          const SnackBar(
            content: Text('Оплата отправлена. Ожидает подтверждения кассой'),
            backgroundColor: AppColors.warning,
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
    final accent = expeditorChromeAccent();
    if (!policy.paymentsEnabled) {
      return Scaffold(
        appBar: AppBar(leading: appBarBackLeading(context), title: const Text('Оплата')),
        body: Center(child: Text(policy.blockPaymentMessage())),
      );
    }
    final ctxAsync = ref.watch(expeditorClientPaymentContextProvider(widget.clientId));
    return Scaffold(
      backgroundColor: expeditorPageBackground(),
      appBar: AppBar(
        leading: appBarBackLeading(context),
        title: const Text('Оплата'),
      ),
      body: ctxAsync.when(
        loading: () => Center(child: CircularProgressIndicator(color: accent)),
        error: (e, _) => Center(child: Text('Ошибка: $e')),
        data: (ctx) => _body(ctx, accent),
      ),
    );
  }

  Widget _body(Map<String, dynamic> ctx, Color accent) {
    final methods = (ctx['payment_methods'] as List?)?.cast<Map>() ?? [];
    final orders = ((ctx['unpaid_orders'] as List?) ?? const [])
        .map((e) => Map<String, dynamic>.from(e as Map))
        .toList();
    final clientDebt = (ctx['client_debt'] as num?)?.toDouble() ?? 0;
    final pending = (ctx['pending_total'] as num?)?.toDouble() ?? 0;
    final maxClient = (ctx['max_payable'] as num?)?.toDouble() ?? 0;
    final currency = ctx['currency_symbol']?.toString() ?? 'UZS';
    final name = ctx['client_name']?.toString() ?? '';
    Map<String, dynamic>? selected;
    for (final o in orders) {
      if ((o['order_id'] as num?)?.toInt() == _orderId) selected = o;
    }
    final maxPayable = selected != null
        ? ((selected['outstanding'] as num?)?.toDouble() ?? 0)
        : maxClient;
    if (_paymentType == null && methods.isNotEmpty) {
      _paymentType = methods.first['payment_type']?.toString();
    }

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        const ExpeditorReturnedPaymentsBanner(),
        if (name.isNotEmpty)
          Text(name, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
        const SizedBox(height: 8),
        Text(
          'Долг клиента: ${formatMoneySpaced(clientDebt)} $currency',
          style: AppTypography.bodyMedium,
        ),
        if (pending > 0)
          Text(
            'Ожидает подтверждения: ${formatMoneySpaced(pending)} $currency',
            style: AppTypography.caption.copyWith(color: AppColors.warning),
          ),
        const SizedBox(height: 12),
        const Text('Оплата', style: AppTypography.labelLarge),
        const SizedBox(height: 6),
        ChoiceChip(
          label: const Text('Общая оплата'),
          selected: _orderId == null,
          onSelected: (_) => setState(() {
            _orderId = null;
            _amountCtrl.text = maxClient > 0 ? formatMoneySpaced(maxClient) : '';
          }),
        ),
        const SizedBox(height: 8),
        const Text('Незакрытые заказы', style: AppTypography.labelLarge),
        if (orders.isEmpty)
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 8),
            child: Text(
              'Нет незакрытых заказов',
              style: AppTypography.caption.copyWith(color: AppColors.textMuted),
            ),
          )
        else
          ...orders.map((o) {
            final id = (o['order_id'] as num?)?.toInt() ?? 0;
            final outstanding = (o['outstanding'] as num?)?.toDouble() ?? 0;
            final consign = o['is_consignment'] == true;
            return ListTile(
              contentPadding: EdgeInsets.zero,
              selected: _orderId == id,
              title: Text('№ ${o['number'] ?? id}'),
              subtitle: Text(consign ? 'Консигнация' : 'Наличные'),
              trailing: Text(formatMoneySpaced(outstanding)),
              onTap: () => setState(() {
                _orderId = id;
                _amountCtrl.text = formatMoneySpaced(outstanding);
              }),
            );
          }),
        const SizedBox(height: 12),
        TextField(
          controller: _amountCtrl,
          keyboardType: TextInputType.number,
          inputFormatters: const [ThousandsTextInputFormatter()],
          decoration: InputDecoration(
            labelText: 'Сумма ($currency)',
            border: const OutlineInputBorder(),
          ),
        ),
        const SizedBox(height: 12),
        ...methods.map((m) {
          final map = Map<String, dynamic>.from(m);
          final pt = map['payment_type']?.toString() ?? '';
          final label = map['name']?.toString() ?? pt;
          return RadioListTile<String>(
            value: pt,
            groupValue: _paymentType,
            title: Text(label),
            onChanged: _submitting ? null : (v) => setState(() => _paymentType = v),
          );
        }),
        if (_error != null)
          Text(_error!, style: const TextStyle(color: AppColors.error)),
        const SizedBox(height: 12),
        FilledButton(
          onPressed: _submitting || maxPayable <= 0.01
              ? null
              : () => _submit(maxPayable),
          style: FilledButton.styleFrom(backgroundColor: accent),
          child: _submitting
              ? const SizedBox(
                  width: 18,
                  height: 18,
                  child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                )
              : const Text('Добавить оплату'),
        ),
      ],
    );
  }
}
