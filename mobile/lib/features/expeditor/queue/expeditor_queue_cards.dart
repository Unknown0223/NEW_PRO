import 'package:flutter/material.dart';

import '../../../core/ui/client_photo_thumb.dart';
import '../../agent/orders/order_create_models.dart' show formatMoneySpaced;
import '../expeditor_status_labels.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';
import 'expeditor_delivery_queue_filter.dart';
import 'tz_expeditor_ui.dart';

/// Stitch `yetkazib_berish` — summary strip (Kutilmoqda / Yetkazildi / Qaytarish).
class QueueSummaryStrip extends StatelessWidget {
  final List<Map<String, dynamic>> rows;
  const QueueSummaryStrip({super.key, required this.rows});

  @override
  Widget build(BuildContext context) {
    int n(String tab) => filterQueueRows(rows, tab).length;
    return TzStatStrip(
      tiles: [
        TzStatTile(
          value: '${n('pending')}',
          label: expeditorLabel('Ожидает', 'Kutilmoqda'),
          color: TzColors.primary,
        ),
        TzStatTile(
          value: '${n('delivered')}',
          label: expeditorLabel('Доставлено', 'Yetkazildi'),
          color: TzColors.success,
        ),
        TzStatTile(
          value: '${n('return')}',
          label: expeditorLabel('Возврат', 'Qaytarish'),
          color: TzColors.error,
        ),
      ],
    );
  }
}

/// Chornoviklar tezkor banneri.
class QueueChornovikBanner extends StatelessWidget {
  final int count;
  final VoidCallback onTap;
  const QueueChornovikBanner({
    super.key,
    required this.count,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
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
          padding: const EdgeInsets.all(TzSpace.md),
          child: Row(
            children: [
              Container(
                width: 40,
                height: 40,
                decoration: BoxDecoration(
                  color: TzColors.warningContainer,
                  borderRadius: BorderRadius.circular(TzRadius.md),
                ),
                child: const Icon(
                  Icons.history,
                  size: 20,
                  color: TzColors.onWarningContainer,
                ),
              ),
              const SizedBox(width: TzSpace.md),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      expeditorLabel(
                        'Черновики: $count заказов',
                        'Chornoviklar: $count ta buyurtma',
                      ),
                      style: TzText.labelLg,
                    ),
                    Text(
                      expeditorLabel(
                        'Незавершённые с прошлых дней',
                        'Avvalgi kunlardan tugallanmaganlar',
                      ),
                      style: TzText.bodySm.copyWith(
                        color: TzColors.onSurfaceVariant,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: TzSpace.sm),
              const Icon(Icons.chevron_right, size: 20, color: TzColors.primary),
            ],
          ),
        ),
      ),
    );
  }
}

enum _QueueKind { pending, delivered, returned, other }

_QueueKind _kindOf(Map<String, dynamic> row) {
  bool inTab(String t) => filterQueueRows([row], t).isNotEmpty;
  if (inTab('pending')) return _QueueKind.pending;
  if (inTab('delivered')) return _QueueKind.delivered;
  if (inTab('return')) return _QueueKind.returned;
  return _QueueKind.other;
}

String _hhmm(String? raw) {
  final dt = DateTime.tryParse(raw ?? '')?.toLocal();
  if (dt == null) return '';
  return '${dt.hour.toString().padLeft(2, '0')}:'
      '${dt.minute.toString().padLeft(2, '0')}';
}

/// Buyurtma kartochkasi (`card-action`).
class QueueOrderCard extends StatelessWidget {
  final Map<String, dynamic> row;
  final bool primaryAction;
  final VoidCallback? onOpen;

  const QueueOrderCard({
    super.key,
    required this.row,
    required this.onOpen,
    this.primaryAction = false,
  });

  @override
  Widget build(BuildContext context) {
    final kind = _kindOf(row);
    final status = row['status']?.toString() ?? '';
    final number = '#${row['number'] ?? row['id'] ?? ''}';
    final name = row['client_name']?.toString() ?? '—';
    final sum = formatMoneySpaced((row['total_sum'] as num?)?.toDouble() ?? 0);
    final pending = kind == _QueueKind.pending;

    final (badgeBg, badgeFg) = switch (kind) {
      _QueueKind.pending => (TzColors.warningContainer, TzColors.onWarningContainer),
      _QueueKind.delivered => (TzColors.successContainer, TzColors.onSuccessContainer),
      _QueueKind.returned => (TzColors.errorContainer, TzColors.onErrorContainer),
      _QueueKind.other => (TzColors.surfaceContainer, TzColors.onSurfaceVariant),
    };
    final amountColor = switch (kind) {
      _QueueKind.delivered => TzColors.success,
      _QueueKind.returned => TzColors.error,
      _ => TzColors.onSurface,
    };

    final deliveredAt = _hhmm(row['delivered_at']?.toString());
    final address = row['address']?.toString().trim() ?? '';
    final subtitle = kind == _QueueKind.delivered && deliveredAt.isNotEmpty
        ? expeditorLabel('Передано в $deliveredAt', '$deliveredAt da topshirildi')
        : address;

    final info = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Wrap(
          spacing: TzSpace.sm,
          runSpacing: 4,
          crossAxisAlignment: WrapCrossAlignment.center,
          children: [
            Text(
              number,
              style: TzText.monoSm.copyWith(
                color: pending ? TzColors.primary : TzColors.onSurfaceVariant,
              ),
            ),
            TzBadge(
              label: expeditorStatusLabel(status),
              background: badgeBg,
              foreground: badgeFg,
            ),
          ],
        ),
        const SizedBox(height: 4),
        Text(name, style: TzText.titleLg),
        if (subtitle.isNotEmpty) ...[
          const SizedBox(height: 4),
          Text(
            subtitle,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: TzText.bodySm.copyWith(color: TzColors.onSurfaceVariant),
          ),
        ],
      ],
    );

    return Material(
      color: TzColors.surfaceLowest,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(TzRadius.lg),
        side: const BorderSide(color: TzColors.outlineVariant),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onOpen,
        child: Padding(
          padding: const EdgeInsets.all(TzSpace.lg),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  if (pending) ...[
                    DecoratedBox(
                      position: DecorationPosition.foreground,
                      decoration: tzOutlined(
                        radius: TzRadius.md,
                        color: Colors.transparent,
                      ),
                      child: ClientPhotoThumb(
                        source: row['photo_url']?.toString(),
                        size: 44,
                        radius: TzRadius.md,
                      ),
                    ),
                    const SizedBox(width: TzSpace.sm),
                  ],
                  Expanded(child: info),
                  const SizedBox(width: TzSpace.sm),
                  Text(sum, style: TzText.monoMd.copyWith(color: amountColor)),
                ],
              ),
              if (pending) ...[
                const SizedBox(height: TzSpace.md),
                TzActionButton(
                  label: expeditorLabel(
                    'Передать и проверить',
                    'Topshirish va tekshirish',
                  ),
                  icon: Icons.fact_check_outlined,
                  filled: primaryAction,
                  onTap: onOpen,
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
