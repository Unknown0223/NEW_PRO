import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/api/expeditor_api.dart';
import '../../../core/auth/biometric_transaction_confirm.dart';
import '../../../core/auth/session.dart';
import '../../../core/face/face_verification_flow.dart';
import '../../../core/ui/agent_ui_extended.dart';
import '../../agent/orders/order_create_models.dart' show formatMoneySpaced;
import '../config/expeditor_config_enforcement.dart';
import '../expeditor_status_labels.dart';
import '../expeditor_providers.dart';
import '../shared/expeditor_client_scope.dart';
import '../shared/expeditor_order_picker.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';
import '../shell/expeditor_drawer.dart';
import 'expeditor_client_payments_page.dart';
import 'expeditor_returned_payments_banner.dart';
import 'tezyuk_pay_chrome.dart';

class ExpeditorPaymentsPage extends ConsumerStatefulWidget {
  const ExpeditorPaymentsPage({super.key});

  @override
  ConsumerState<ExpeditorPaymentsPage> createState() =>
      _ExpeditorPaymentsPageState();
}

class _ExpeditorPaymentsPageState extends ConsumerState<ExpeditorPaymentsPage> {
  final _amountCtrl = TextEditingController();
  String? _selectedPaymentType;
  bool _submitting = false;

  @override
  void dispose() {
    _amountCtrl.dispose();
    super.dispose();
  }

  int? _orderIdFromRoute() {
    final uri = GoRouterState.of(context).uri;
    final raw = uri.queryParameters['order_id'];
    if (raw == null) return null;
    return int.tryParse(raw);
  }

  Future<void> _submit(int orderId, String slug) async {
    final amount = parseGroupedNumber(_amountCtrl.text);
    final pt = _selectedPaymentType;
    if (amount <= 0 || pt == null || pt.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            expeditorLabel(
              'Введите сумму и способ оплаты',
              'Summa va to\'lov usulini kiriting',
            ),
          ),
        ),
      );
      return;
    }
    setState(() => _submitting = true);
    try {
      final policy = ExpeditorConfigPolicy.fromMobileConfig(
        ref.read(sessionProvider).mobileConfig,
      );
      final confirmed = await BiometricTransactionConfirm.confirm(
        ref,
        context: context,
        required: policy.fingerprintRequired,
        reason: expeditorLabel('Подтвердите оплату', 'To\'lovni tasdiqlang'),
      );
      if (!confirmed) return;
      if (!mounted) return;
      if (!await FaceVerificationFlow.ensure(
        context,
        ref,
        verifyContext: 'payment_accept',
        orderId: orderId,
        title: expeditorLabel(
          'Подтверждение лица при оплате',
          'To\'lovda yuzni tasdiqlash',
        ),
      )) {
        return;
      }
      await ref.read(expeditorApiProvider).createPayment(
            slug,
            orderId,
            paymentType: pt,
            amount: amount,
          );
      ref.invalidate(expeditorPaymentContextProvider(orderId));
      ref.invalidate(expeditorOrderDetailProvider(orderId));
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              expeditorLabel(
                'Заявка на оплату отправлена. Ожидайте подтверждения кассы.',
                'To\'lov arizasi yuborildi. Kassa tasdiqlashini kuting.',
              ),
            ),
            backgroundColor: TzColors.warning,
          ),
        );
        if (context.canPop()) context.pop();
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('$e'), backgroundColor: TzColors.error),
        );
      }
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final session = ref.watch(sessionProvider);
    final policy = ExpeditorConfigPolicy.fromMobileConfig(session.mobileConfig);
    final orderId = _orderIdFromRoute();
    final clientId = parseOptionalClientId(
      GoRouterState.of(context).uri.queryParameters['client_id'],
    );
    final slug = session.tenantSlug ?? '';

    if (!policy.paymentsEnabled) {
      return Scaffold(
        backgroundColor: TzColors.background,
        drawer: const ExpeditorDrawer(),
        appBar: tzPayAppBar(
          leading: const TzBackSquare(),
          title: expeditorLabel('Оплаты', 'To\'lovlar'),
        ),
        body: Center(child: Text(policy.blockPaymentMessage())),
      );
    }

    if (orderId == null && clientId != null) {
      return ExpeditorClientPaymentsPage(clientId: clientId);
    }

    if (orderId == null) {
      return ExpeditorOrderPicker(
        title: expeditorLabel('Заказ для оплаты', 'To\'lov uchun zakaz'),
        emptyMessage: expeditorLabel(
          'Нет доставленных заказов для приёма оплаты',
          'To\'lov qabul qilish uchun yetkazilgan zakaz yo\'q',
        ),
        onlyDelivered: true,
        onlyWithDebt: true,
        header: const ExpeditorReturnedPaymentsBanner(),
        onSelect: (id) => context.replace('/payments?order_id=$id'),
      );
    }

    final ctxAsync = ref.watch(expeditorPaymentContextProvider(orderId));

    return Scaffold(
      backgroundColor: TzColors.background,
      drawer: const ExpeditorDrawer(),
      appBar: tzPayAppBar(
        leading: const TzBackSquare(),
        title: expeditorLabel('Новая оплата', 'Yangi to\'lov'),
        subtitle: Text(
          '#$orderId',
          style: TzText.monoSm.copyWith(color: TzColors.onSurfaceVariant),
        ),
      ),
      body: ctxAsync.when(
        data: (ctx) => _form(ctx, policy, orderId, slug),
        loading: () => const Center(
          child: CircularProgressIndicator(color: TzColors.primary),
        ),
        error: (e, _) =>
            Center(child: Text(expeditorLabel('Ошибка: $e', 'Xatolik: $e'))),
      ),
    );
  }

  Widget _form(
    Map<String, dynamic> ctx,
    ExpeditorConfigPolicy policy,
    int orderId,
    String slug,
  ) {
    final methods = ((ctx['payment_methods'] as List?) ?? const [])
        .map((e) => Map<String, dynamic>.from(e as Map))
        .where((m) => (m['payment_type']?.toString() ?? '').isNotEmpty)
        .toList();
    final remaining = (ctx['remaining'] as num?)?.toDouble() ?? 0;
    final pendingTotal = (ctx['pending_total'] as num?)?.toDouble() ?? 0;
    final pendingRows = (ctx['pending_payments'] as List?)?.cast<Map>() ?? [];
    final currency =
        ctx['currency_symbol']?.toString() ?? policy.currencySymbol;
    final strict = (ctx['strict_payment_method'] as bool?) ??
        policy.deliveryPaymentMethodStrict;
    final canSubmit = remaining > 0.01;
    final locked = strict && methods.length == 1;

    if (_selectedPaymentType == null && methods.isNotEmpty) {
      _selectedPaymentType = methods.first['payment_type']?.toString();
    }
    if (locked) {
      _selectedPaymentType = methods.first['payment_type']?.toString();
    }
    if (_amountCtrl.text.isEmpty && remaining > 0) {
      _amountCtrl.text = formatMoneySpaced(remaining);
    }
    final muted = TzText.bodySm.copyWith(color: TzColors.onSurfaceVariant);

    return ListView(
      padding: const EdgeInsets.fromLTRB(
        TzSpace.page,
        TzSpace.lg,
        TzSpace.page,
        TzSpace.xl,
      ),
      children: [
        Container(
          padding: const EdgeInsets.all(TzSpace.lg),
          decoration: tzCard(),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                expeditorLabel('Остаток', 'Qoldiq'),
                style:
                    TzText.labelMd.copyWith(color: TzColors.onSurfaceVariant),
              ),
              Text(
                '${formatMoneySpaced(remaining)} $currency',
                style: TzText.headlineMd.copyWith(
                  color: remaining > 0.01 ? TzColors.error : TzColors.success,
                  fontFeatures: const [FontFeature.tabularFigures()],
                ),
              ),
              if (pendingTotal > 0) ...[
                const SizedBox(height: TzSpace.xs),
                Text(
                  '${expeditorLabel('Ожидает подтверждения', 'Tasdiqlash kutilmoqda')}: ${formatMoneySpaced(pendingTotal)} $currency',
                  style: TzText.bodySm.copyWith(color: TzColors.warning),
                ),
              ],
              for (final p in pendingRows) ...[
                const SizedBox(height: TzSpace.sm),
                _pendingRow(Map<String, dynamic>.from(p), currency),
              ],
            ],
          ),
        ),
        const SizedBox(height: TzSpace.lg),
        Container(
          padding: const EdgeInsets.all(TzSpace.lg),
          decoration: tzCard(),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              TzFieldLabel('${expeditorLabel('Сумма', 'Summa')} ($currency)'),
              TextField(
                controller: _amountCtrl,
                keyboardType: TextInputType.number,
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
                    for (final m in methods)
                      (
                        m['payment_type'].toString(),
                        expeditorPayMethodLabel(
                          m['payment_type']?.toString(),
                          fallback: m['name']?.toString(),
                        ),
                      ),
                  ],
                  selected: _selectedPaymentType,
                  onSelect: locked || _submitting
                      ? null
                      : (v) => setState(() => _selectedPaymentType = v),
                ),
              const SizedBox(height: TzSpace.lg),
              FilledButton.icon(
                style: FilledButton.styleFrom(
                  minimumSize: const Size.fromHeight(48),
                ),
                onPressed: _submitting || !canSubmit
                    ? null
                    : () => _submit(orderId, slug),
                icon: _submitting
                    ? const SizedBox(
                        height: 18,
                        width: 18,
                        child: CircularProgressIndicator(
                          strokeWidth: 2,
                          color: TzColors.onPrimary,
                        ),
                      )
                    : const Icon(Icons.face_outlined, size: 18),
                label: Text(
                  expeditorLabel('Отправить заявку', 'Ariza yuborish'),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _pendingRow(Map<String, dynamic> m, String currency) {
    final wf = m['workflow_status']?.toString() ?? '';
    final (_, bg, fg) = expeditorPayStatusStyle(wf);
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                '${formatMoneySpaced((m['amount'] as num?)?.toDouble() ?? 0)} $currency',
                style: TzText.monoMd,
              ),
              Text(
                expeditorLabel(
                  'Подтверждается в веб-панели через «Заявки на оплату экспедиторов»',
                  'Veb panelda ekspeditor to\'lovlari orqali tasdiqlanadi',
                ),
                style: TzText.bodySm.copyWith(color: TzColors.onSurfaceVariant),
              ),
            ],
          ),
        ),
        const SizedBox(width: TzSpace.sm),
        TzPill(
          label: expeditorPaymentWorkflowLabel(wf),
          background: bg,
          foreground: fg,
        ),
      ],
    );
  }
}
