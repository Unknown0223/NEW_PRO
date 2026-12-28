import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/format/money_display.dart';
import '../expeditor_providers.dart';
import '../shared/expeditor_history_filter.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';
import 'expeditor_debtor_date_filter.dart';

export 'expeditor_debtor_date_filter.dart';

class DebtorPanelMessage extends StatelessWidget {
  final String text;
  const DebtorPanelMessage(this.text, {super.key});

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(vertical: TzSpace.lg),
        child: Text(
          text,
          textAlign: TextAlign.center,
          style: TzText.bodySm.copyWith(color: TzColors.onSurfaceVariant),
        ),
      );
}

Widget _loader() => const Padding(
      padding: EdgeInsets.all(TzSpace.xl),
      child: Center(child: CircularProgressIndicator(color: TzColors.primary)),
    );

/// «Akt sverki» — jadval: Sana | Amal | Summa.
class DebtorLedgerPanel extends ConsumerWidget {
  final int clientId;
  final HistoryDateRange range;
  const DebtorLedgerPanel({
    super.key,
    required this.clientId,
    required this.range,
  });

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final q = (clientId: clientId, from: range.fromIso, to: range.toIso);
    final ledger = ref.watch(expeditorClientLedgerProvider(q));
    final head = TzText.labelSm.copyWith(color: TzColors.onSurfaceVariant);
    return Container(
      padding: const EdgeInsets.all(TzSpace.lg),
      decoration: tzCard(),
      child: ledger.when(
        loading: _loader,
        error: (e, _) =>
            DebtorPanelMessage(expeditorLabel('Ошибка: $e', 'Xatolik: $e')),
        data: (d) {
          final rows = ((d['rows'] as List?) ?? const [])
              .map((e) => Map<String, dynamic>.from(e as Map))
              .toList();
          return Column(
            children: [
              Padding(
                padding: const EdgeInsets.symmetric(vertical: TzSpace.sm),
                child: Row(
                  children: [
                    SizedBox(
                      width: 56,
                      child: Text(expeditorLabel('Дата', 'Sana'), style: head),
                    ),
                    Expanded(
                      child: Text(
                        expeditorLabel('Операция / Документ', 'Amal / Hujjat'),
                        style: head,
                      ),
                    ),
                    Text(expeditorLabel('Сумма', 'Summa'), style: head),
                  ],
                ),
              ),
              const Divider(height: 1, color: TzColors.outlineVariant),
              if (rows.isEmpty)
                DebtorPanelMessage(
                  expeditorLabel(
                    'По выбранному фильтру записей нет',
                    'Tanlangan filtr bo\'yicha yozuv topilmadi',
                  ),
                )
              else
                for (var i = 0; i < rows.length; i++) ...[
                  if (i > 0)
                    const Divider(height: 1, color: TzColors.outlineVariant),
                  _row(rows[i]),
                ],
            ],
          );
        },
      ),
    );
  }

  Widget _row(Map<String, dynamic> r) {
    final amount = (r['amount'] as num?)?.toDouble() ?? 0;
    final isPayment = amount > 0;
    final number = r['order_number']?.toString();
    final type = r['type_label']?.toString().trim();
    final title = (type != null && type.isNotEmpty)
        ? type
        : isPayment
            ? expeditorLabel('Оплата', 'To\'lov')
            : expeditorLabel('Заказ', 'Zakaz');
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 10),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 56,
            child: Text(
              debtorFormatDate(r['date']?.toString(), pattern: 'dd.MM') ?? '—',
              style: TzText.monoSm,
            ),
          ),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title, style: TzText.bodySm),
                if (number != null && number.isNotEmpty)
                  Text(
                    '#$number',
                    style: TzText.labelSm
                        .copyWith(color: TzColors.onSurfaceVariant),
                  ),
              ],
            ),
          ),
          const SizedBox(width: TzSpace.sm),
          Text(
            '${isPayment ? '-' : ''}${formatMoneySpaced(amount.abs())}',
            style: TzText.monoSm.copyWith(
              color: isPayment ? TzColors.success : TzColors.error,
            ),
          ),
        ],
      ),
    );
  }
}

String _orderStatusLabel(String status) {
  switch (status.trim().toLowerCase()) {
    case 'delivered':
      return expeditorLabel('Доставлено', 'Yetkazildi');
    case 'returned':
      return expeditorLabel('Возврат', 'Qaytarildi');
    case 'cancelled':
      return expeditorLabel('Отменено', 'Bekor qilindi');
    case 'delivering':
      return expeditorLabel('В пути', 'Yo\'lda');
    case 'picking':
      return expeditorLabel('Сборка', 'Yig\'ilmoqda');
    default:
      return status;
  }
}

/// «Buyurtmalar» — mijoz zakazlari.
class DebtorOrdersPanel extends ConsumerWidget {
  final int clientId;
  final HistoryDateRange range;
  const DebtorOrdersPanel({
    super.key,
    required this.clientId,
    required this.range,
  });

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final q = (clientId: clientId, from: range.fromIso, to: range.toIso);
    return ref.watch(expeditorClientOrdersProvider(q)).when(
          loading: _loader,
          error: (e, _) =>
              DebtorPanelMessage(expeditorLabel('Ошибка: $e', 'Xatolik: $e')),
          data: (rows) {
            if (rows.isEmpty) {
              return DebtorPanelMessage(
                expeditorLabel(
                  'По выбранному фильтру заказов нет',
                  'Tanlangan filtr bo\'yicha zakaz topilmadi',
                ),
              );
            }
            return Column(
              children: [
                for (final o in rows) ...[
                  DebtorLineCard(
                    title: '#${o['order_number'] ?? o['id'] ?? ''}',
                    titleMono: true,
                    subtitle: [
                      debtorFormatDate(o['date']?.toString()),
                      _orderStatusLabel(o['status']?.toString() ?? ''),
                      o['payment_method']?.toString(),
                    ]
                        .whereType<String>()
                        .where((s) => s.isNotEmpty)
                        .join(' • '),
                    amount: (o['total_sum'] as num?)?.toDouble() ?? 0,
                  ),
                  const SizedBox(height: TzSpace.sm),
                ],
              ],
            );
          },
        );
  }
}

class DebtorLineCard extends StatelessWidget {
  final String title;
  final bool titleMono;
  final String subtitle;
  final double amount;
  final Color? amountColor;
  final Widget? extra;
  const DebtorLineCard({
    super.key,
    required this.title,
    required this.subtitle,
    required this.amount,
    this.titleMono = false,
    this.amountColor,
    this.extra,
  });

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(TzSpace.md),
        decoration: tzCard(),
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: titleMono
                        ? TzText.monoSm.copyWith(color: TzColors.primary)
                        : TzText.labelLg,
                  ),
                  if (subtitle.isNotEmpty)
                    Text(
                      subtitle,
                      style: TzText.bodySm
                          .copyWith(color: TzColors.onSurfaceVariant),
                    ),
                  if (extra != null) extra!,
                ],
              ),
            ),
            const SizedBox(width: TzSpace.sm),
            Text(
              formatMoneySpaced(amount),
              style: TzText.monoMd.copyWith(color: amountColor),
            ),
          ],
        ),
      );
}
