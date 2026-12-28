import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../../../core/format/money_display.dart';
import '../../../core/time/work_region_time.dart';
import '../home/tezyuk_home_header.dart' show TezyukSquareButton;
import '../payments/tezyuk_pay_chrome.dart' show TzStoreAvatar, tzSom;
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';

/// «Joriy qarz balansi» kartochkasi.
class DebtorBalanceCard extends StatelessWidget {
  final double balance;
  final String place;
  final VoidCallback onCall;
  const DebtorBalanceCard({
    super.key,
    required this.balance,
    required this.place,
    required this.onCall,
  });

  @override
  Widget build(BuildContext context) {
    final muted = TzText.bodySm.copyWith(color: TzColors.onSurfaceVariant);
    return Container(
      padding: const EdgeInsets.all(TzSpace.lg),
      decoration: tzCard(),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  expeditorLabel('Текущий долг', 'Joriy qarz balansi'),
                  style:
                      TzText.labelMd.copyWith(color: TzColors.onSurfaceVariant),
                ),
                FittedBox(
                  fit: BoxFit.scaleDown,
                  alignment: Alignment.centerLeft,
                  child: Text(
                    tzSom(balance.abs()),
                    style: TzText.displayLg.copyWith(
                      color: balance < 0 ? TzColors.error : TzColors.success,
                      fontFeatures: const [FontFeature.tabularFigures()],
                    ),
                  ),
                ),
                if (place.isNotEmpty) ...[
                  const SizedBox(height: TzSpace.xs),
                  Text(
                    place,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: muted,
                  ),
                ],
              ],
            ),
          ),
          TezyukSquareButton(
            tooltip: expeditorLabel('Вызов', 'Qo\'ng\'iroq'),
            icon: Icons.call_outlined,
            iconColor: TzColors.primary,
            onTap: onCall,
          ),
        ],
      ),
    );
  }
}

/// «Muddat: bugun» / «Muddat: 5 kun o'tgan» / «Muddat: 12.11.2026».
(String, bool)? expeditorDebtorDueLabel(String? raw) {
  if (raw == null || raw.isEmpty) return null;
  final dt = DateTime.tryParse(raw);
  if (dt == null) return null;
  final now = workRegionNow();
  final due = workRegionNow(dt);
  final days = DateTime(now.year, now.month, now.day)
      .difference(DateTime(due.year, due.month, due.day))
      .inDays;
  final prefix = expeditorLabel('Срок', 'Muddat');
  if (days > 0) {
    return (
      '$prefix: ${expeditorLabel('просрочено $days дн', '$days kun o\'tgan')}',
      true,
    );
  }
  if (days == 0) {
    return ('$prefix: ${expeditorLabel('сегодня', 'bugun')}', false);
  }
  return ('$prefix: ${DateFormat('dd.MM.yyyy').format(due)}', false);
}

class ExpeditorDebtorCard extends StatelessWidget {
  final String name;
  final String? address;
  final double balance;
  final double? openingDebt;
  final double? enteredDebt;
  final String? dueAt;
  final VoidCallback? onTap;

  const ExpeditorDebtorCard({
    super.key,
    required this.name,
    required this.address,
    required this.balance,
    this.openingDebt,
    this.enteredDebt,
    required this.dueAt,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final due = expeditorDebtorDueLabel(dueAt);
    final muted = TzText.bodySm.copyWith(color: TzColors.onSurfaceVariant);
    final split = [
      if (openingDebt != null)
        '${expeditorLabel('Начальный', 'Boshlang\'ich')}: ${formatMoneySpaced(openingDebt!)}',
      if (enteredDebt != null)
        '${expeditorLabel('Из операций', 'Operatsiyalardan')}: ${formatMoneySpaced(enteredDebt!)}',
    ];
    final radius = BorderRadius.circular(TzRadius.lg);

    return Material(
      color: TzColors.surfaceLowest,
      shape: RoundedRectangleBorder(
        borderRadius: radius,
        side: const BorderSide(color: TzColors.outlineVariant),
      ),
      child: InkWell(
        onTap: onTap,
        borderRadius: radius,
        child: Padding(
          padding: const EdgeInsets.all(TzSpace.lg),
          child: Row(
            children: [
              const TzStoreAvatar(),
              const SizedBox(width: TzSpace.sm),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      name,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: TzText.titleMd,
                    ),
                    const SizedBox(height: 4),
                    if (due != null)
                      Text(
                        due.$1,
                        style: due.$2
                            ? TzText.bodySm.copyWith(color: TzColors.error)
                            : muted,
                      )
                    else if (address != null && address!.isNotEmpty)
                      Text(
                        address!,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: muted,
                      ),
                    if (split.isNotEmpty) ...[
                      const SizedBox(height: 2),
                      Text(split.join(' • '), style: muted),
                    ],
                  ],
                ),
              ),
              const SizedBox(width: TzSpace.sm),
              Column(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  Text(
                    formatMoneySpaced(balance.abs()),
                    style: TzText.monoMd.copyWith(
                      color: balance < 0 ? TzColors.error : TzColors.success,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    '${expeditorLabel('Акт сверки', 'Akt sverki')} →',
                    style: TzText.labelMd.copyWith(color: TzColors.primary),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}
