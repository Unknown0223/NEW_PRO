import 'package:flutter/material.dart';

import '../../agent/orders/order_create_models.dart' show formatMoneySpaced;
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';
import 'expeditor_home_model.dart';
import 'tezyuk_home_header.dart';

const _tabular = [FontFeature.tabularFigures()];

class TezyukOtmetkaStrip extends StatelessWidget {
  final HomeOtmetkaChip chip;
  final VoidCallback onTap;
  const TezyukOtmetkaStrip({super.key, required this.chip, required this.onTap});

  @override
  Widget build(BuildContext context) {
    final radius = BorderRadius.circular(TzRadius.lg);
    return Material(
      color: TzColors.surfaceLowest,
      shape: RoundedRectangleBorder(
        borderRadius: radius,
        side: const BorderSide(color: TzColors.cardBorder),
      ),
      child: InkWell(
        onTap: onTap,
        borderRadius: radius,
        child: Padding(
          padding: const EdgeInsets.all(TzSpace.md),
          child: Row(
            children: [
              Container(
                width: 40,
                height: 40,
                decoration: BoxDecoration(
                  color: TzColors.successContainer,
                  borderRadius: BorderRadius.circular(TzRadius.md),
                ),
                child: const Icon(
                  Icons.verified_user_outlined,
                  size: 20,
                  color: TzColors.onSuccessContainer,
                ),
              ),
              const SizedBox(width: TzSpace.md),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(chip.label, style: TzText.labelLg),
                    Text(
                      chip.subtitle ??
                          expeditorLabel('Открыть табель', 'Tabelni ochish'),
                      style: TzText.bodySm
                          .copyWith(color: TzColors.onSurfaceVariant),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: TzSpace.sm),
              const Icon(
                Icons.chevron_right,
                size: 20,
                color: TzColors.primary,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class TezyukDailyPlanHero extends StatelessWidget {
  final HomeDailyPlan plan;
  const TezyukDailyPlanHero({super.key, required this.plan});

  @override
  Widget build(BuildContext context) {
    final pct = plan.pct.clamp(0, 100);
    const onPrimary = TzColors.onPrimary;
    return Container(
      padding: const EdgeInsets.all(TzSpace.lg),
      decoration: BoxDecoration(
        color: TzColors.primary,
        borderRadius: BorderRadius.circular(TzRadius.lg),
        boxShadow: tzShadowSm,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      expeditorLabel('План на день', 'Kunlik reja'),
                      style: TzText.labelMd.copyWith(
                        color: onPrimary.withValues(alpha: 0.8),
                      ),
                    ),
                    const SizedBox(height: 2),
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.baseline,
                      textBaseline: TextBaseline.alphabetic,
                      children: [
                        Text(
                          '${pct.toInt()}%',
                          style: TzText.displayLg.copyWith(
                            color: onPrimary,
                            fontFeatures: _tabular,
                          ),
                        ),
                        const SizedBox(width: TzSpace.sm),
                        Flexible(
                          child: Text(
                            '${plan.visited} / ${plan.total} ${expeditorLabel('визитов', 'tashrif')}',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TzText.bodyMd.copyWith(
                              color: onPrimary.withValues(alpha: 0.9),
                              fontFeatures: _tabular,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
              const SizedBox(width: TzSpace.sm),
              Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: tzPill(onPrimary.withValues(alpha: 0.15)),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(Icons.schedule, size: 16, color: onPrimary),
                    const SizedBox(width: TzSpace.xs),
                    Text(
                      '${plan.remaining} ${expeditorLabel('осталось', 'ta qoldi')}',
                      style: TzText.labelSm.copyWith(
                        color: onPrimary,
                        fontFeatures: _tabular,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: TzSpace.md),
          ClipRRect(
            borderRadius: BorderRadius.circular(TzRadius.full),
            child: LinearProgressIndicator(
              value: (pct / 100).clamp(0.0, 1.0),
              minHeight: 10,
              backgroundColor: onPrimary.withValues(alpha: 0.25),
              color: onPrimary,
            ),
          ),
        ],
      ),
    );
  }
}

class TezyukMetricTiles extends StatelessWidget {
  final double? collected;
  final int delivered;
  final int remaining;
  const TezyukMetricTiles({
    super.key,
    required this.collected,
    required this.delivered,
    required this.remaining,
  });

  @override
  Widget build(BuildContext context) {
    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Expanded(
            child: _Tile(
              title: expeditorLabel('Собранные деньги', 'Yig\'ilgan pul'),
              icon: Icons.payments_outlined,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    collected == null ? '—' : formatMoneySpaced(collected!),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TzText.headlineMd.copyWith(fontFeatures: _tabular),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    expeditorLabel('сум • нал и карта', 'so\'m • naqd va karta'),
                    style: TzText.bodySm
                        .copyWith(color: TzColors.onSurfaceVariant),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(width: TzSpace.md),
          Expanded(
            child: _Tile(
              title: expeditorLabel('Заказы', 'Buyurtmalar'),
              icon: Icons.inventory_2_outlined,
              child: Column(
                children: [
                  _OrderRow(
                    color: TzColors.success,
                    label: expeditorLabel('Доставлено', 'Yetkazildi'),
                    value: '$delivered ${expeditorLabel('шт', 'ta')}',
                  ),
                  const SizedBox(height: TzSpace.xs),
                  _OrderRow(
                    color: TzColors.error,
                    label: expeditorLabel('Осталось', 'Qoldi'),
                    value: '$remaining ${expeditorLabel('шт', 'ta')}',
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _OrderRow extends StatelessWidget {
  final Color color;
  final String label;
  final String value;
  const _OrderRow({
    required this.color,
    required this.label,
    required this.value,
  });

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Container(
          width: 8,
          height: 8,
          decoration: BoxDecoration(color: color, shape: BoxShape.circle),
        ),
        const SizedBox(width: 6),
        Expanded(
          child: Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TzText.bodySm.copyWith(color: color),
          ),
        ),
        const SizedBox(width: TzSpace.xs),
        Text(
          value,
          style: TzText.titleMd.copyWith(
            fontFamily: TzFonts.display,
            color: color,
            fontFeatures: _tabular,
          ),
        ),
      ],
    );
  }
}

class _Tile extends StatelessWidget {
  final String title;
  final IconData icon;
  final Widget child;
  const _Tile({required this.title, required this.icon, required this.child});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(TzSpace.lg),
      decoration: tzCard().copyWith(boxShadow: tzShadowSm),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  title,
                  style:
                      TzText.labelMd.copyWith(color: TzColors.onSurfaceVariant),
                ),
              ),
              const SizedBox(width: TzSpace.xs),
              Icon(icon, size: 18, color: TzColors.primary),
            ],
          ),
          const SizedBox(height: TzSpace.sm),
          child,
        ],
      ),
    );
  }
}
