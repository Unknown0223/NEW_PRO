import 'package:flutter/material.dart';

import '../../../core/format/money_display.dart';
import '../expeditor_status_labels.dart';
import '../payments/tezyuk_pay_chrome.dart';
import '../shared/expeditor_history_filter.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';
import 'expeditor_debtor_panels.dart';

/// «To'lovlar» — vizit bo'yicha guruhlangan to'lovlar + qaytarilgan zakazlar.
class DebtorPaymentsPanel extends StatelessWidget {
  final List<dynamic> payments;
  final List<dynamic> returns;
  final HistoryDateRange range;
  const DebtorPaymentsPanel({
    super.key,
    required this.payments,
    required this.returns,
    required this.range,
  });

  @override
  Widget build(BuildContext context) {
    final groups = <String, List<Map<String, dynamic>>>{};
    for (final raw in payments) {
      final p = Map<String, dynamic>.from(raw as Map);
      if (!debtorRangeContains(range, p['paid_at']?.toString())) continue;
      final key = p['visit_group']?.toString() ?? 'p${p['id']}';
      groups.putIfAbsent(key, () => []).add(p);
    }
    final rets = returns
        .map((e) => Map<String, dynamic>.from(e as Map))
        .where((o) => debtorRangeContains(range, o['date']?.toString()))
        .toList();

    if (groups.isEmpty && rets.isEmpty) {
      return DebtorPanelMessage(
        expeditorLabel(
          'По выбранному фильтру оплат нет',
          'Tanlangan filtr bo\'yicha to\'lov topilmadi',
        ),
      );
    }
    return Column(
      children: [
        for (final g in groups.values) ...[
          _PaymentGroupCard(g),
          const SizedBox(height: TzSpace.sm),
        ],
        for (final o in rets) ...[
          DebtorLineCard(
            title:
                '${expeditorLabel('Возврат', 'Qaytarish')} #${o['order_number'] ?? o['id'] ?? ''}',
            subtitle: debtorFormatDate(o['date']?.toString()) ?? '',
            amount: (o['total_sum'] as num?)?.toDouble() ?? 0,
            amountColor: TzColors.warning,
          ),
          const SizedBox(height: TzSpace.sm),
        ],
      ],
    );
  }
}

class _PaymentGroupCard extends StatelessWidget {
  final List<Map<String, dynamic>> items;
  const _PaymentGroupCard(this.items);

  @override
  Widget build(BuildContext context) {
    final byMethod = <String, double>{};
    for (final p in items) {
      final m = expeditorPayMethodLabel(p['payment_type']?.toString());
      byMethod[m] =
          (byMethod[m] ?? 0) + ((p['amount'] as num?)?.toDouble() ?? 0);
    }
    final total = byMethod.values.fold<double>(0, (s, v) => s + v);
    final agent = items
        .map((p) => p['agent_name']?.toString())
        .firstWhere((s) => s != null && s.isNotEmpty, orElse: () => null);
    final statuses = items
        .map((p) => p['workflow_status']?.toString() ?? 'confirmed')
        .toSet();
    final status = statuses.length == 1
        ? expeditorPaymentWorkflowLabel(statuses.first)
        : null;
    final title = byMethod.length == 1
        ? expeditorLabel(
            'Оплата: ${byMethod.keys.first}',
            '${byMethod.keys.first} to\'lov',
          )
        : byMethod.keys.join(' + ');
    final subtitle = [
      debtorFormatDate(items.first['paid_at']?.toString()),
      agent,
      status,
    ].whereType<String>().where((s) => s.isNotEmpty).join(' • ');

    return DebtorLineCard(
      title: title,
      subtitle: subtitle,
      amount: total,
      amountColor: TzColors.success,
      extra: byMethod.length > 1
          ? Padding(
              padding: const EdgeInsets.only(top: 2),
              child: Text(
                byMethod.entries
                    .map((e) => '${e.key}: ${formatMoneySpaced(e.value)}')
                    .join(' • '),
                style:
                    TzText.labelSm.copyWith(color: TzColors.onSurfaceVariant),
              ),
            )
          : null,
    );
  }
}
