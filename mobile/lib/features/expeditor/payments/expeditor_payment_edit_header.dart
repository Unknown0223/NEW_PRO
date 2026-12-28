import 'package:flutter/material.dart';

import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';
import 'expeditor_returned_payments_page.dart' show formatReturnedLeft;
import 'tezyuk_pay_chrome.dart';

/// Zakaz qoldig'i, mijoz qarzi, kutilayotgan summa.
class ExpeditorPaymentContextInfo extends StatelessWidget {
  final double remaining;
  final double clientDebt;
  final double pendingTotal;
  final bool nothingPayable;
  const ExpeditorPaymentContextInfo({
    super.key,
    required this.remaining,
    required this.clientDebt,
    required this.pendingTotal,
    required this.nothingPayable,
  });

  @override
  Widget build(BuildContext context) {
    final muted = TzText.bodySm.copyWith(color: TzColors.onSurfaceVariant);
    final debt =
        '${expeditorLabel('Долг клиента', 'Mijoz qarzi')}: ${tzSom(clientDebt)}';
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          remaining > 0
              ? '${expeditorLabel('Остаток по заказу', 'Zakaz qoldig\'i')}: ${tzSom(remaining)}'
              : debt,
          style: muted,
        ),
        if (remaining > 0 && clientDebt > remaining) Text(debt, style: muted),
        if (pendingTotal > 0)
          Text(
            '${expeditorLabel('Ожидает подтверждения', 'Tasdiqlash kutilmoqda')}: ${tzSom(pendingTotal)}',
            style: TzText.bodySm.copyWith(color: TzColors.warning),
          ),
        if (nothingPayable) ...[
          const SizedBox(height: TzSpace.sm),
          TzNoticeBox(
            pendingTotal > 0
                ? expeditorLabel(
                    'Оплата уже внесена и ожидает подтверждения кассой.',
                    'To\'lov kiritilgan va kassa tasdig\'ini kutmoqda.',
                  )
                : expeditorLabel(
                    'По этому заказу нет суммы к оплате.',
                    'Bu zakaz bo\'yicha to\'lanadigan summa yo\'q.',
                  ),
          ),
        ],
      ],
    );
  }
}

/// Modal sarlavhasi: mijoz, «#zakaz • Kassir qaytargan», taymer, yopish.
class ExpeditorPaymentEditHeader extends StatelessWidget {
  final String title;
  final Map<String, dynamic>? returned;
  final VoidCallback? onClose;
  const ExpeditorPaymentEditHeader({
    super.key,
    required this.title,
    required this.returned,
    required this.onClose,
  });

  @override
  Widget build(BuildContext context) {
    final r = returned;
    final client = r?['client_name']?.toString();
    final orderNumber = r?['order_number']?.toString();
    final exp =
        DateTime.tryParse(r?['expires_at']?.toString() ?? '')?.toLocal();
    final left = exp?.difference(DateTime.now());
    final meta = [
      if (orderNumber != null && orderNumber.isNotEmpty) '#$orderNumber',
      if (r != null) expeditorLabel('Возвращено кассиром', 'Kassir qaytargan'),
    ].join(' • ');
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                client ?? title,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TzText.titleMd.copyWith(fontFamily: TzFonts.display),
              ),
              if (meta.isNotEmpty)
                Text(
                  meta,
                  style:
                      TzText.monoSm.copyWith(color: TzColors.onSurfaceVariant),
                ),
            ],
          ),
        ),
        if (left != null) ...[
          TzPill(
            label: formatReturnedLeft(left),
            mono: true,
            background: TzColors.errorContainer,
            foreground: TzColors.onErrorContainer,
          ),
          const SizedBox(width: 6),
        ],
        SizedBox(
          width: 32,
          height: 32,
          child: Material(
            color: TzColors.surfaceLow,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(TzRadius.md),
              side: const BorderSide(color: TzColors.outlineVariant),
            ),
            child: InkWell(
              borderRadius: BorderRadius.circular(TzRadius.md),
              onTap: onClose,
              child: const Icon(Icons.close, size: 18),
            ),
          ),
        ),
      ],
    );
  }
}
