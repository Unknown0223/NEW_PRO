import 'package:flutter/material.dart';

import '../../../core/map/route_map_stop.dart';
import '../../agent/orders/order_create_models.dart' show formatMoneySpaced;
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';

/// Xarita ustidagi kichik tugma — `w-9 h-9 rounded-md border shadow-sm`.
class ExpeditorMapFab extends StatelessWidget {
  final IconData icon;
  final VoidCallback? onTap;
  final Color color;
  final String? tooltip;

  const ExpeditorMapFab({
    super.key,
    required this.icon,
    this.onTap,
    this.color = TzColors.onSurface,
    this.tooltip,
  });

  @override
  Widget build(BuildContext context) {
    final shape = RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(TzRadius.md),
      side: const BorderSide(color: TzColors.outlineVariant),
    );
    final btn = Material(
      color: TzColors.surfaceLowest,
      shape: shape,
      elevation: 1,
      shadowColor: const Color(0x14000000),
      child: InkWell(
        onTap: onTap,
        customBorder: shape,
        child: SizedBox(
          width: 36,
          height: 36,
          child: Icon(icon, size: 18, color: color),
        ),
      ),
    );
    return tooltip == null ? btn : Tooltip(message: tooltip!, child: btn);
  }
}

/// Chap yuqori — «Yandex Maps» yoki geolokatsiya holati.
class ExpeditorMapSourceChip extends StatelessWidget {
  final bool locating;

  const ExpeditorMapSourceChip({super.key, required this.locating});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: TzColors.surfaceLowest.withValues(alpha: 0.95),
        borderRadius: BorderRadius.circular(TzRadius.md),
        border: Border.all(color: TzColors.outlineVariant),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (locating)
            const SizedBox(
              width: 10,
              height: 10,
              child: CircularProgressIndicator(
                strokeWidth: 1.5,
                color: TzColors.primary,
              ),
            )
          else
            Container(
              width: 8,
              height: 8,
              decoration: const BoxDecoration(
                color: TzColors.error,
                shape: BoxShape.circle,
              ),
            ),
          const SizedBox(width: 6),
          Text(
            locating
                ? expeditorLabel('Геолокация…', 'Geolokatsiya…')
                : 'Yandex Maps',
            style: TzText.labelSm,
          ),
        ],
      ),
    );
  }
}

/// Pastki kartochka — tanlangan nuqta (`#15 • Navbatdagi manzil`).
class ExpeditorMapStopCard extends StatelessWidget {
  final RouteMapStop stop;
  final Map<String, dynamic>? row;
  final bool isNext;
  final double? distanceKm;
  final VoidCallback? onDetails;
  final VoidCallback onRoute;

  const ExpeditorMapStopCard({
    super.key,
    required this.stop,
    required this.row,
    required this.isNext,
    required this.distanceKm,
    required this.onDetails,
    required this.onRoute,
  });

  String get _label {
    final state = stop.visited
        ? expeditorLabel('Завершено', 'Yakunlandi')
        : isNext
            ? expeditorLabel('Следующий адрес', 'Navbatdagi manzil')
            : expeditorLabel('Ожидает', 'Kutilmoqda');
    final idx = stop.orderIndex;
    return idx == null ? state : '#$idx • $state';
  }

  String get _title {
    final km = distanceKm;
    if (km == null) return stop.name;
    final dist = km < 1
        ? expeditorLabel('${(km * 1000).round()} м', '${(km * 1000).round()} m')
        : expeditorLabel(
            '${km.toStringAsFixed(1)} км',
            '${km.toStringAsFixed(1)} km',
          );
    return '${stop.name} ($dist)';
  }

  String get _meta {
    final address = row?['address']?.toString().trim() ?? '';
    final sum = (row?['total_sum'] as num?)?.toDouble();
    return [
      if (address.isNotEmpty) address,
      if (sum != null) '${formatMoneySpaced(sum)} ${expeditorLabel('сум', 'so\'m')}',
    ].join(' • ');
  }

  @override
  Widget build(BuildContext context) {
    final meta = _meta;
    return Material(
      color: TzColors.surfaceLowest,
      elevation: 4,
      shadowColor: const Color(0x22000000),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(TzRadius.md),
        side: const BorderSide(color: TzColors.outlineVariant),
      ),
      child: InkWell(
        onTap: onDetails,
        borderRadius: BorderRadius.circular(TzRadius.md),
        child: Padding(
          padding: const EdgeInsets.all(TzSpace.md),
          child: Row(
            children: [
              Expanded(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      _label,
                      style: TzText.labelSm.copyWith(color: TzColors.secondary),
                    ),
                    Text(
                      _title,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TzText.titleMd,
                    ),
                    if (meta.isNotEmpty)
                      Text(
                        meta,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TzText.bodySm
                            .copyWith(color: TzColors.onSurfaceVariant),
                      ),
                  ],
                ),
              ),
              const SizedBox(width: TzSpace.sm),
              Material(
                color: TzColors.primary,
                borderRadius: BorderRadius.circular(TzRadius.md),
                child: InkWell(
                  onTap: onRoute,
                  borderRadius: BorderRadius.circular(TzRadius.md),
                  child: Padding(
                    padding:
                        const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Icon(
                          Icons.navigation_outlined,
                          size: 16,
                          color: TzColors.onPrimary,
                        ),
                        const SizedBox(width: 4),
                        Text(
                          'Yandex',
                          style:
                              TzText.labelMd.copyWith(color: TzColors.onPrimary),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
