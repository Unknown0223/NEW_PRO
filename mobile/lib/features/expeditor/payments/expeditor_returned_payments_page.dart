import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../agent/orders/order_create_models.dart' show formatMoneySpaced;
import '../expeditor_providers.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';
import 'expeditor_payment_sheet.dart';
import 'expeditor_returned_payments_banner.dart';
import 'tezyuk_pay_chrome.dart';

String formatReturnedLeft(Duration d) {
  if (d.isNegative) return '00:00';
  final m = d.inMinutes.remainder(60).toString().padLeft(2, '0');
  final s = d.inSeconds.remainder(60).toString().padLeft(2, '0');
  if (d.inHours > 0) {
    return '${d.inHours.toString().padLeft(2, '0')}:$m:$s';
  }
  return '$m:$s';
}

/// «To'lovni o'zgartirish» — kassir qaytargan to'lovlar (jonli taymer).
class ExpeditorReturnedPaymentsPage extends ConsumerStatefulWidget {
  const ExpeditorReturnedPaymentsPage({super.key});

  @override
  ConsumerState<ExpeditorReturnedPaymentsPage> createState() =>
      _ExpeditorReturnedPaymentsPageState();
}

class _ExpeditorReturnedPaymentsPageState
    extends ConsumerState<ExpeditorReturnedPaymentsPage> {
  Timer? _ticker;

  @override
  void initState() {
    super.initState();
    _ticker = Timer.periodic(const Duration(seconds: 1), (_) {
      if (mounted) setState(() {});
    });
  }

  @override
  void dispose() {
    _ticker?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final async = ref.watch(expeditorReturnedPaymentsProvider);
    final now = DateTime.now();
    final visible = activeReturnedPayments(
      async.valueOrNull ?? const <Map<String, dynamic>>[],
      now,
    );

    return Scaffold(
      backgroundColor: TzColors.background,
      appBar: tzPayAppBar(
        leading: TzBackSquare(onTap: () => Navigator.of(context).maybePop()),
        title: expeditorLabel('Изменить оплату', 'To\'lovni o\'zgartirish'),
        subtitle: Text(
          expeditorLabel(
            'Оплаты, возвращённые кассиром',
            'Kassir qaytargan to\'lovlar',
          ),
          style: TzText.labelSm.copyWith(color: TzColors.onSurfaceVariant),
        ),
        actions: [
          TzPill(
            label: expeditorLabel(
              'Активно: ${visible.length}',
              '${visible.length} ta faol',
            ),
            background: TzColors.tertiaryContainer,
            foreground: TzColors.onTertiaryContainer,
          ),
        ],
      ),
      body: RefreshIndicator(
        color: TzColors.primary,
        onRefresh: () async =>
            ref.invalidate(expeditorReturnedPaymentsProvider),
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.fromLTRB(
            TzSpace.page,
            TzSpace.lg,
            TzSpace.page,
            TzSpace.section,
          ),
          children: [
            const _CashierNotice(),
            const SizedBox(height: TzSpace.md),
            Row(
              children: [
                Expanded(
                  child: Text(
                    expeditorLabel(
                      'Разрешённые оплаты',
                      'Ruxsat berilgan to\'lovlar',
                    ),
                    style: TzText.labelMd
                        .copyWith(color: TzColors.onSurfaceVariant),
                  ),
                ),
                Text(
                  expeditorLabel('Живой таймер', 'Jonli taymer'),
                  style:
                      TzText.monoSm.copyWith(color: TzColors.onSurfaceVariant),
                ),
              ],
            ),
            const SizedBox(height: TzSpace.md),
            if (async.isLoading && !async.hasValue)
              const Padding(
                padding: EdgeInsets.all(TzSpace.xl),
                child: Center(
                  child: CircularProgressIndicator(color: TzColors.primary),
                ),
              )
            else if (visible.isEmpty)
              TzEmptyBlock(
                icon: Icons.timer_off_outlined,
                title: expeditorLabel(
                  'Нет активных оплат',
                  'Faol to\'lovlar yo\'q',
                ),
                message: expeditorLabel(
                  'Все оплаты, возвращённые кассиром, завершены или срок истёк.',
                  'Kassir tomonidan tahrirlashga qaytarilgan barcha to\'lovlar '
                      'yakunlandi yoki muddati tugadi.',
                ),
              )
            else
              for (final m in visible) ...[
                _ReturnedCard(item: m, now: now),
                const SizedBox(height: 10),
              ],
          ],
        ),
      ),
    );
  }
}

class _CashierNotice extends StatelessWidget {
  const _CashierNotice();

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(TzSpace.md),
      decoration: BoxDecoration(
        color: TzColors.tertiaryContainer,
        borderRadius: BorderRadius.circular(TzRadius.lg),
        border: Border.all(color: TzColors.warning),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 36,
            height: 36,
            decoration: BoxDecoration(
              color: TzColors.warning,
              borderRadius: BorderRadius.circular(TzRadius.md),
            ),
            child: const Icon(
              Icons.notifications_active_outlined,
              size: 20,
              color: Colors.white,
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  expeditorLabel('Уведомление кассира', 'Kassir bildirgisi'),
                  style: TzText.labelMd
                      .copyWith(color: TzColors.onTertiaryContainer),
                ),
                const SizedBox(height: 2),
                Text(
                  expeditorLabel(
                    'До окончания таймера можно изменить сумму и способ оплаты. '
                        'После этого запись автоматически исчезнет из списка.',
                    'Belgilangan taymer tugaguncha to\'lov summasi va turini '
                        'tahrirlashingiz mumkin. Vaqt tugagach yozuv ro\'yxatdan '
                        'avtomatik o\'chiriladi.',
                  ),
                  style: TzText.bodySm
                      .copyWith(color: TzColors.onTertiaryContainer),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _ReturnedCard extends StatelessWidget {
  final Map<String, dynamic> item;
  final DateTime now;
  const _ReturnedCard({required this.item, required this.now});

  (Color, Color) _typeColors(String? type) {
    switch ((type ?? '').trim().toLowerCase()) {
      case 'cash':
        return (TzColors.successContainer, TzColors.onSuccessContainer);
      case 'card':
      case 'terminal':
        return (TzColors.primaryContainer, Colors.white);
      case 'transfer':
      case 'bank':
        return (TzColors.secondaryContainer, TzColors.onSecondaryContainer);
      default:
        return (TzColors.errorContainer, TzColors.onErrorContainer);
    }
  }

  @override
  Widget build(BuildContext context) {
    final exp =
        DateTime.tryParse(item['expires_at']?.toString() ?? '')?.toLocal();
    final left = exp != null ? exp.difference(now) : Duration.zero;
    final urgent = left.inSeconds <= 60;
    final orderId = item['order_id'] as int?;
    final client = item['client_name']?.toString() ?? '—';
    final orderNumber = item['order_number']?.toString();
    final amount = (item['amount'] as num?)?.toDouble() ?? 0;
    final type = item['payment_type']?.toString();
    final reason = item['reason']?.toString().trim();
    final (typeBg, typeFg) = _typeColors(type);

    return Container(
      padding: const EdgeInsets.all(TzSpace.md),
      decoration: tzCard(),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const TzStoreAvatar(),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      client,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TzText.titleMd,
                    ),
                    const SizedBox(height: 4),
                    Wrap(
                      spacing: TzSpace.sm,
                      runSpacing: 4,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      children: [
                        Text(
                          '${formatMoneySpaced(amount)} ${tzSomUnit()}',
                          style: TzText.monoMd,
                        ),
                        TzPill(
                          label: expeditorPayMethodLabel(type),
                          background: typeBg,
                          foreground: typeFg,
                        ),
                      ],
                    ),
                  ],
                ),
              ),
              const SizedBox(width: TzSpace.sm),
              Column(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  TzPill(
                    label: formatReturnedLeft(left),
                    icon: Icons.timer_outlined,
                    mono: true,
                    background: urgent
                        ? TzColors.errorContainer
                        : TzColors.tertiaryContainer,
                    foreground: urgent
                        ? TzColors.onErrorContainer
                        : TzColors.onTertiaryContainer,
                  ),
                  if (orderNumber != null && orderNumber.isNotEmpty) ...[
                    const SizedBox(height: 6),
                    Text(
                      '#$orderNumber',
                      style: TzText.monoSm
                          .copyWith(color: TzColors.onSurfaceVariant),
                    ),
                  ],
                ],
              ),
            ],
          ),
          const SizedBox(height: TzSpace.sm),
          Divider(
            height: 1,
            color: TzColors.outlineVariant.withValues(alpha: 0.6),
          ),
          const SizedBox(height: TzSpace.sm),
          if (reason != null && reason.isNotEmpty) ...[
            Text(
              '${expeditorLabel('Комментарий кассира', 'Kassir izohi')}: $reason',
              style: TzText.bodySm.copyWith(color: TzColors.onSurfaceVariant),
            ),
            const SizedBox(height: TzSpace.sm),
          ],
          Align(
            alignment: Alignment.centerRight,
            child: FilledButton.icon(
              style: FilledButton.styleFrom(
                minimumSize: const Size(0, 32),
                padding: const EdgeInsets.symmetric(horizontal: 12),
                textStyle: TzText.labelSm.copyWith(fontWeight: FontWeight.w600),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(TzRadius.md),
                ),
              ),
              onPressed: orderId == null
                  ? null
                  : () => showExpeditorPaymentSheet(
                        context,
                        orderId: orderId,
                        title: expeditorLabel(
                          'Изменить оплату',
                          'To\'lovni o\'zgartirish',
                        ),
                        returned: item,
                      ),
              icon: const Icon(Icons.edit_outlined, size: 15),
              label: Text(expeditorLabel('Изменить', 'O\'zgartirish')),
            ),
          ),
        ],
      ),
    );
  }
}
