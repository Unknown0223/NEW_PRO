import 'package:flutter/material.dart';

import '../../../core/ui/client_photo_thumb.dart';
import '../../agent/orders/order_create_models.dart' show formatMoneySpaced;
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';
import 'expeditor_visits_tezyuk_filter.dart';
import 'tezyuk_visits_chrome.dart';

/// Stitch `card-action` — tashrif kartochkasi.
class TzVisitCard extends StatelessWidget {
  final Map<String, dynamic> row;
  final bool isNext;
  final VoidCallback onOpen;
  final VoidCallback onBalanceTap;
  final VoidCallback? onNavigate;
  final VoidCallback? onCall;

  const TzVisitCard({
    super.key,
    required this.row,
    required this.isNext,
    required this.onOpen,
    required this.onBalanceTap,
    this.onNavigate,
    this.onCall,
  });

  String get _subtitle {
    final address = row['address']?.toString().trim() ?? '';
    final items = (row['item_count'] as num?)?.toInt();
    return [
      if (address.isNotEmpty) address,
      if (items != null) expeditorLabel('$items товаров', '$items ta mahsulot'),
    ].join(' • ');
  }

  Widget _pill(bool done, double balance) {
    final status = (row['status']?.toString() ?? '').toLowerCase();
    if (done) {
      final returned = status == 'returned';
      return TzStatusPill(
        text: returned
            ? expeditorLabel('Возвращено', 'Qaytarildi')
            : expeditorLabel('Завершено', 'Yakunlandi'),
        icon: returned ? Icons.assignment_return_outlined : Icons.check_circle_outline,
        background: returned ? TzColors.errorContainer : TzColors.successContainer,
        foreground:
            returned ? TzColors.onErrorContainer : TzColors.onSuccessContainer,
      );
    }
    if (balance < 0) {
      return GestureDetector(
        onTap: onBalanceTap,
        child: TzStatusPill(
          text: expeditorLabel(
            'Долг: ${formatMoneySpaced(balance.abs())}',
            'Qarz: ${formatMoneySpaced(balance.abs())}',
          ),
          background: TzColors.errorContainer,
          foreground: TzColors.onErrorContainer,
        ),
      );
    }
    return TzStatusPill(
      text: isNext
          ? expeditorLabel('Следующий', 'Navbatdagi')
          : expeditorLabel('Ожидает', 'Kutilmoqda'),
      background: TzColors.warningContainer,
      foreground: TzColors.onWarningContainer,
    );
  }

  @override
  Widget build(BuildContext context) {
    final name = row['client_name']?.toString() ?? '—';
    final balance = (row['balance'] as num?)?.toDouble() ?? 0;
    final orderSum = (row['total_sum'] as num?)?.toDouble() ?? 0;
    final done = tezyukVisitIsDone(row);
    final subtitle = _subtitle;
    final sideAction = !done && balance < 0 && onCall != null
        ? (Icons.call_outlined, onCall!, expeditorLabel('Позвонить клиенту', 'Mijozga qo\'ng\'iroq qilish'))
        : onNavigate != null
            ? (Icons.navigation_outlined, onNavigate!, expeditorLabel('Открыть маршрут', 'Yo\'nalishni ochish'))
            : onCall != null
                ? (Icons.call_outlined, onCall!, expeditorLabel('Позвонить клиенту', 'Mijozga qo\'ng\'iroq qilish'))
                : null;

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
                  Container(
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(TzRadius.md),
                      border: Border.all(color: TzColors.outlineVariant),
                    ),
                    child: ClientPhotoThumb(
                      source: row['photo_url']?.toString(),
                      size: 42,
                      radius: TzRadius.md - 1,
                    ),
                  ),
                  const SizedBox(width: TzSpace.sm),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Align(
                          alignment: Alignment.centerLeft,
                          child: _pill(done, balance),
                        ),
                        const SizedBox(height: TzSpace.xs),
                        Text(
                          name,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: TzText.titleLg,
                        ),
                        if (subtitle.isNotEmpty) ...[
                          const SizedBox(height: TzSpace.xs),
                          Text(
                            subtitle,
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: TzText.bodySm
                                .copyWith(color: TzColors.onSurfaceVariant),
                          ),
                        ],
                      ],
                    ),
                  ),
                  const SizedBox(width: TzSpace.sm),
                  Text(
                    formatMoneySpaced(orderSum),
                    style: TzText.monoMd.copyWith(
                      color: done ? TzColors.success : TzColors.onSurface,
                    ),
                  ),
                ],
              ),
              if (!done) ...[
                const SizedBox(height: TzSpace.md),
                Row(
                  children: [
                    Expanded(
                      child: TzActionButton(
                        label: expeditorLabel('Начать визит', 'Tashrifni boshlash'),
                        icon: Icons.where_to_vote_outlined,
                        onTap: onOpen,
                        background:
                            isNext ? TzColors.primary : TzColors.surfaceLow,
                        foreground:
                            isNext ? TzColors.onPrimary : TzColors.primary,
                        border: isNext
                            ? BorderSide.none
                            : const BorderSide(color: TzColors.outlineVariant),
                      ),
                    ),
                    if (sideAction != null) ...[
                      const SizedBox(width: TzSpace.sm),
                      TzIconBox(
                        icon: sideAction.$1,
                        iconSize: 20,
                        tooltip: sideAction.$3,
                        onTap: sideAction.$2,
                      ),
                    ],
                  ],
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
