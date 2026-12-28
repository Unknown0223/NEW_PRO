import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../../../core/time/work_region_time.dart';
import '../../agent/orders/order_create_models.dart' show formatMoneySpaced;
import '../expeditor_status_labels.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';
import 'tezyuk_pay_chrome.dart';

String? expeditorPaymentTimeLabel(Map<String, dynamic> p) {
  final raw = p['paid_at']?.toString() ??
      p['received_at']?.toString() ??
      p['created_at']?.toString();
  final dt = raw == null ? null : DateTime.tryParse(raw);
  if (dt == null) return null;
  final wr = workRegionNow(dt);
  final today = workRegionNow();
  final sameDay =
      wr.year == today.year && wr.month == today.month && wr.day == today.day;
  return DateFormat(sameDay ? 'HH:mm' : 'dd.MM, HH:mm').format(wr);
}

/// To'lovlar ro'yxati kartochkasi: mijoz, usul • vaqt, summa, holat.
class ExpeditorPaymentRowCard extends StatelessWidget {
  final Map<String, dynamic> payment;
  const ExpeditorPaymentRowCard({super.key, required this.payment});

  @override
  Widget build(BuildContext context) {
    final p = payment;
    final wf = p['workflow_status']?.toString() ?? 'confirmed';
    final (label, bg, fg) = expeditorPayStatusStyle(wf);
    final amount = (p['amount'] as num?)?.toDouble() ?? 0;
    final client = p['client_name']?.toString().trim();
    final orderNumber = p['order_number']?.toString();
    final time = expeditorPaymentTimeLabel(p);
    final meta = [
      expeditorPayMethodLabel(p['payment_type']?.toString()),
      if (time != null) time,
    ].join(' • ');
    final s = wf.trim().toLowerCase();
    final amountColor = s == 'confirmed'
        ? TzColors.success
        : s == 'rejected'
            ? TzColors.error
            : TzColors.onSurface;

    return Container(
      padding: const EdgeInsets.all(TzSpace.lg),
      decoration: tzCard(),
      child: Row(
        children: [
          const TzStoreAvatar(),
          const SizedBox(width: TzSpace.sm),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  (client == null || client.isEmpty)
                      ? (orderNumber != null ? '#$orderNumber' : '—')
                      : client,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TzText.titleMd,
                ),
                const SizedBox(height: 4),
                Text(
                  meta,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style:
                      TzText.bodySm.copyWith(color: TzColors.onSurfaceVariant),
                ),
              ],
            ),
          ),
          const SizedBox(width: TzSpace.sm),
          Column(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Text(
                formatMoneySpaced(amount),
                style: TzText.monoMd.copyWith(color: amountColor),
              ),
              const SizedBox(height: 4),
              TzPill(label: label, background: bg, foreground: fg),
            ],
          ),
        ],
      ),
    );
  }
}

/// Mijoz bo'yicha jamlangan to'lovlar kartochkasi.
class ExpeditorPaymentClientCard extends StatelessWidget {
  final Map<String, dynamic> group;
  const ExpeditorPaymentClientCard({super.key, required this.group});

  @override
  Widget build(BuildContext context) {
    final total = (group['total'] as num?)?.toDouble() ?? 0;
    final count = (group['payments'] as List?)?.length ?? 0;
    return Container(
      padding: const EdgeInsets.all(TzSpace.lg),
      decoration: tzCard(),
      child: Row(
        children: [
          const TzStoreAvatar(),
          const SizedBox(width: TzSpace.sm),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  group['client_name']?.toString() ?? '—',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TzText.titleMd,
                ),
                const SizedBox(height: 4),
                Text(
                  expeditorLabel('Платежей: $count', 'To\'lovlar: $count'),
                  style:
                      TzText.bodySm.copyWith(color: TzColors.onSurfaceVariant),
                ),
              ],
            ),
          ),
          Text(
            formatMoneySpaced(total),
            style: TzText.monoMd.copyWith(color: TzColors.success),
          ),
        ],
      ),
    );
  }
}

/// «Qo'ldagi naqd» / «Terminal / Karta» — kassa tasdiqlamagan to'lovlar.
class ExpeditorCashSummary extends StatelessWidget {
  final List<Map<String, dynamic>> payments;
  const ExpeditorCashSummary({super.key, required this.payments});

  @override
  Widget build(BuildContext context) {
    var cash = 0.0;
    var other = 0.0;
    for (final p in payments) {
      final wf = p['workflow_status']?.toString() ?? '';
      if (!expeditorPaymentIsPending(wf)) continue;
      final a = (p['amount'] as num?)?.toDouble() ?? 0;
      if (expeditorPayIsCash(p['payment_type']?.toString())) {
        cash += a;
      } else {
        other += a;
      }
    }
    return Row(
      children: [
        Expanded(
          child: _tile(
            label: expeditorLabel('Наличные на руках', 'Qo\'ldagi naqd'),
            value: cash,
            filled: true,
          ),
        ),
        const SizedBox(width: TzSpace.md),
        Expanded(
          child: _tile(
            label: expeditorLabel('Терминал / Карта', 'Terminal / Karta'),
            value: other,
            filled: false,
          ),
        ),
      ],
    );
  }

  Widget _tile({
    required String label,
    required double value,
    required bool filled,
  }) {
    final fg = filled ? TzColors.onPrimary : TzColors.onSurface;
    final muted = filled
        ? TzColors.onPrimary.withValues(alpha: 0.8)
        : TzColors.onSurfaceVariant;
    return Container(
      padding: const EdgeInsets.all(TzSpace.lg),
      decoration: filled
          ? BoxDecoration(
              color: TzColors.primary,
              borderRadius: BorderRadius.circular(TzRadius.lg),
              boxShadow: const [
                BoxShadow(
                  color: Color(0x0D000000),
                  blurRadius: 2,
                  offset: Offset(0, 1),
                ),
              ],
            )
          : tzCard(),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, style: TzText.labelMd.copyWith(color: muted)),
          const SizedBox(height: 4),
          FittedBox(
            fit: BoxFit.scaleDown,
            alignment: Alignment.centerLeft,
            child: Text(
              formatMoneySpaced(value),
              style: TzText.headlineMd.copyWith(
                color: fg,
                fontFeatures: const [FontFeature.tabularFigures()],
              ),
            ),
          ),
          const SizedBox(height: 4),
          Text(tzSomUnit(), style: TzText.bodySm.copyWith(color: muted)),
        ],
      ),
    );
  }
}
