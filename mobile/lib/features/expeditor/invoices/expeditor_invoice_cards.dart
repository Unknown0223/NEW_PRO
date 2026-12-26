import 'package:flutter/material.dart';

import '../../agent/orders/order_create_models.dart' show formatMoneySpaced;
import '../queue/tz_expeditor_ui.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';

String _dayKey(DateTime d) =>
    '${d.year}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';

bool _isToday(Map<String, dynamic> d) {
  final raw = d['ship_date']?.toString() ?? '';
  if (raw.length < 10) return false;
  return raw.substring(0, 10) == _dayKey(DateTime.now());
}

/// Tezkor filtr kaliti: `all`, `pending`, `approved`, `today`, `wh:<id>`.
List<Map<String, dynamic>> applyInvoiceQuickFilter(
  List<Map<String, dynamic>> rows,
  String key,
) {
  if (key == 'all') return rows;
  return rows.where((d) {
    if (key == 'pending') return d['status'] == 'waiting_confirmation';
    if (key == 'approved') return d['status'] == 'confirmed';
    if (key == 'today') return _isToday(d);
    if (key.startsWith('wh:')) return '${d['warehouse_id']}' == key.substring(3);
    return true;
  }).toList();
}

class InvoiceQuickChip {
  final String key;
  final String label;
  final IconData icon;
  final Color iconColor;
  const InvoiceQuickChip(this.key, this.label, this.icon, this.iconColor);
}

List<InvoiceQuickChip> invoiceQuickChips(List<Map<String, dynamic>> rows) {
  final warehouses = <String, String>{};
  for (final d in rows) {
    final id = d['warehouse_id'];
    final name = d['warehouse_name']?.toString().trim() ?? '';
    if (id != null && name.isNotEmpty) warehouses['$id'] = name;
  }
  final whList = warehouses.entries.toList();
  return [
    InvoiceQuickChip('all', expeditorLabel('Все', 'Hammasi'), Icons.apps, TzColors.onPrimary),
    InvoiceQuickChip('pending', expeditorLabel('Ожидает', 'Kutilmoqda'), Icons.schedule, TzColors.warning),
    InvoiceQuickChip('approved', expeditorLabel('Подтверждён', 'Tasdiqlangan'), Icons.check_circle_outline, TzColors.success),
    for (var i = 0; i < whList.length; i++)
      InvoiceQuickChip(
        'wh:${whList[i].key}',
        whList[i].value,
        i.isEven ? Icons.warehouse_outlined : Icons.local_shipping_outlined,
        i.isEven ? TzColors.primary : TzColors.secondary,
      ),
    InvoiceQuickChip('today', expeditorLabel('Сегодня', 'Bugun'), Icons.today_outlined, TzColors.primary),
  ];
}

/// 3 ustunli filtr panjarasi (ikonka + nom + soni).
class InvoiceQuickChipGrid extends StatelessWidget {
  final List<InvoiceQuickChip> chips;
  final List<Map<String, dynamic>> rows;
  final String selected;
  final ValueChanged<String> onSelected;

  const InvoiceQuickChipGrid({
    super.key,
    required this.chips,
    required this.rows,
    required this.selected,
    required this.onSelected,
  });

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (_, c) {
        final w = (c.maxWidth - 16) / 3;
        return Wrap(
          spacing: TzSpace.sm,
          runSpacing: TzSpace.sm,
          children: [
            for (final chip in chips)
              SizedBox(width: w, child: _chip(chip)),
          ],
        );
      },
    );
  }

  Widget _chip(InvoiceQuickChip chip) {
    final sel = chip.key == selected;
    final count = applyInvoiceQuickFilter(rows, chip.key).length;
    final fg = sel ? TzColors.onPrimary : TzColors.onSurface;
    return Material(
      color: sel ? TzColors.primary : TzColors.surfaceLowest,
      elevation: sel ? 1 : 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(TzRadius.md),
        side: sel ? BorderSide.none : const BorderSide(color: TzColors.outlineVariant),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: () => onSelected(chip.key),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
          child: Row(
            children: [
              Icon(chip.icon, size: 15, color: sel ? TzColors.onPrimary : chip.iconColor),
              const SizedBox(width: 4),
              Expanded(
                child: Text(
                  chip.label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TzText.labelSm.copyWith(color: fg),
                ),
              ),
              const SizedBox(width: 4),
              Text(
                '$count',
                style: TzText.monoSm.copyWith(
                  color: sel
                      ? TzColors.onPrimary.withValues(alpha: 0.9)
                      : TzColors.onSurfaceVariant,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// `tabs-horizontal` segment: Yuklash / Qaytarish.
class InvoiceTypeTabs extends StatelessWidget {
  final int index;
  final List<String> labels;
  final ValueChanged<int> onChanged;

  const InvoiceTypeTabs({
    super.key,
    required this.index,
    required this.labels,
    required this.onChanged,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(4),
      decoration: BoxDecoration(
        color: TzColors.surfaceContainer,
        borderRadius: BorderRadius.circular(TzRadius.md),
      ),
      child: Row(
        children: [
          for (var i = 0; i < labels.length; i++) ...[
            if (i > 0) const SizedBox(width: 4),
            Expanded(
              child: Material(
                color: i == index ? TzColors.surfaceLowest : Colors.transparent,
                borderRadius: BorderRadius.circular(TzRadius.sm),
                child: InkWell(
                  borderRadius: BorderRadius.circular(TzRadius.sm),
                  onTap: () => onChanged(i),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 8),
                    child: Text(
                      labels[i],
                      textAlign: TextAlign.center,
                      style: TzText.labelMd.copyWith(
                        color: i == index ? TzColors.primary : TzColors.onSurfaceVariant,
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

String _whenLabel(Map<String, dynamic> d) {
  final dt = DateTime.tryParse(
    (d['confirmed_at'] ?? d['created_at'])?.toString() ?? '',
  )?.toLocal();
  if (dt == null) return '';
  final now = DateTime.now();
  final today = DateTime(now.year, now.month, now.day);
  final day = DateTime(dt.year, dt.month, dt.day);
  if (day == today) {
    return '${dt.hour.toString().padLeft(2, '0')}:${dt.minute.toString().padLeft(2, '0')}';
  }
  if (today.difference(day).inDays == 1) return expeditorLabel('Вчера', 'Kecha');
  return '${dt.day.toString().padLeft(2, '0')}.${dt.month.toString().padLeft(2, '0')}.${dt.year}';
}

/// Yukxat kartochkasi.
class InvoiceStitchCard extends StatelessWidget {
  final Map<String, dynamic> doc;
  final VoidCallback onTap;

  const InvoiceStitchCard({super.key, required this.doc, required this.onTap});

  @override
  Widget build(BuildContext context) {
    final isReturn = doc['doc_type']?.toString() == 'return';
    final waiting = doc['status'] == 'waiting_confirmation';
    final id = doc['id']?.toString() ?? '—';
    final sum = formatMoneySpaced((doc['total_sum'] as num?)?.toDouble() ?? 0);
    final orders = (doc['order_numbers'] as List?)?.length ?? 0;
    final warehouse = doc['warehouse_name']?.toString().trim() ?? '';
    final title = warehouse.isNotEmpty
        ? warehouse
        : (isReturn
            ? expeditorLabel('Возврат на склад', 'Omborga qaytarish')
            : '—');
    final when = _whenLabel(doc);
    final subtitle = [
      if (orders > 0) expeditorLabel('$orders заказ(ов)', '$orders ta buyurtma'),
      if (when.isNotEmpty) when,
    ].join(' • ');

    final numberColor = isReturn
        ? TzColors.error
        : (waiting ? TzColors.primary : TzColors.onSurface);
    final amountColor = isReturn
        ? TzColors.error
        : (waiting ? TzColors.onSurface : TzColors.success);
    final badgeLabel = waiting
        ? (isReturn
            ? expeditorLabel('Ожидает', 'Kutilmoqda')
            : expeditorLabel('Ожидает подтверждения', 'Tasdiq kutilmoqda'))
        : expeditorLabel('Подтверждён', 'Tasdiqlangan');
    final showAction = waiting && !isReturn;

    return Material(
      color: TzColors.surfaceLowest,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(TzRadius.lg),
        side: const BorderSide(color: TzColors.outlineVariant),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(TzSpace.lg),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Wrap(
                          spacing: TzSpace.sm,
                          runSpacing: 4,
                          crossAxisAlignment: WrapCrossAlignment.center,
                          children: [
                            Text('#$id', style: TzText.monoMd.copyWith(color: numberColor)),
                            TzBadge(
                              label: badgeLabel,
                              background: waiting
                                  ? TzColors.warningContainer
                                  : TzColors.successContainer,
                              foreground: waiting
                                  ? TzColors.onWarningContainer
                                  : TzColors.onSuccessContainer,
                            ),
                          ],
                        ),
                        const SizedBox(height: 4),
                        Text(title, style: TzText.titleMd),
                        if (subtitle.isNotEmpty) ...[
                          const SizedBox(height: 4),
                          Text(
                            subtitle,
                            style: TzText.bodySm.copyWith(color: TzColors.onSurfaceVariant),
                          ),
                        ],
                      ],
                    ),
                  ),
                  const SizedBox(width: TzSpace.sm),
                  Text(
                    isReturn ? '-$sum' : sum,
                    style: TzText.monoMd.copyWith(color: amountColor),
                  ),
                ],
              ),
              if (showAction) ...[
                const SizedBox(height: TzSpace.md),
                TzActionButton(
                  label: expeditorLabel('Проверить и подтвердить', 'Tekshirish va tasdiqlash'),
                  textStyle: TzText.labelMd,
                  onTap: onTap,
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
