import 'package:flutter/material.dart';

import '../queue/tz_expeditor_ui.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';
import 'expeditor_stock_groups.pure.dart';
import 'expeditor_stock_summary.dart';

String _qty(num? v) {
  final d = (v ?? 0).toDouble();
  if (d == d.roundToDouble()) return d.toInt().toString();
  return d
      .toStringAsFixed(3)
      .replaceFirst(RegExp(r'0+$'), '')
      .replaceFirst(RegExp(r'\.$'), '');
}

/// Stitch `mashinadagi_qoldiq` — ro'yxat tanasi.
class TzStockList extends StatelessWidget {
  final List<Map<String, dynamic>> products;
  final Map<String, dynamic> totals;
  final Future<void> Function() onRefresh;

  const TzStockList({
    super.key,
    required this.products,
    required this.totals,
    required this.onRefresh,
  });

  @override
  Widget build(BuildContext context) {
    final triad = stockTriadFromTotals(totals) ?? summarizeStock(products);
    final volume = stockVolumeTotals(products);
    final groups = groupStockByCategory(
      products,
      uncategorized: expeditorLabel('Без категории', 'Kategoriyasiz'),
    );
    return RefreshIndicator(
      color: TzColors.primary,
      onRefresh: onRefresh,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(
          TzSpace.page,
          TzSpace.lg,
          TzSpace.page,
          40,
        ),
        children: [
          TzStatStrip(
            tiles: [
              TzStatTile(
                value: _qty(triad.loaded),
                label: expeditorLabel('Загружено', 'Yuklangan'),
              ),
              TzStatTile(
                value: _qty(triad.delivered),
                label: expeditorLabel('Доставлено', 'Yetkazildi'),
                color: TzColors.success,
              ),
              TzStatTile(
                value: _qty(triad.remaining),
                label: expeditorLabel('Осталось', 'Qoldi'),
                color: TzColors.primary,
              ),
            ],
          ),
          if (volume.hasVolume) ...[
            const SizedBox(height: TzSpace.sm),
            _VolumeCard(volume: volume),
          ],
          for (final g in groups) ...[
            SizedBox(height: g == groups.first ? TzSpace.lg : TzSpace.md),
            _CategoryAccordion(group: g),
          ],
        ],
      ),
    );
  }
}

class _VolumeCard extends StatelessWidget {
  final StockVolumeTotals volume;
  const _VolumeCard({required this.volume});

  @override
  Widget build(BuildContext context) {
    final useVolume = volume.loadedVolumeM3 > 0;
    final loaded = useVolume ? volume.loadedVolumeM3 : volume.loadedWeightKg;
    final rem = useVolume ? volume.remainingVolumeM3 : volume.remainingWeightKg;
    final ratio = loaded > 0 ? (rem / loaded).clamp(0.0, 1.0) : 0.0;
    final pct = (ratio * 100).round();
    final muted = TzText.bodySm.copyWith(color: TzColors.onSurfaceVariant);
    return Container(
      padding: const EdgeInsets.all(TzSpace.md),
      decoration: tzOutlined(radius: TzRadius.md),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              const Icon(
                Icons.view_in_ar_outlined,
                size: 20,
                color: TzColors.primary,
              ),
              const SizedBox(width: TzSpace.sm),
              Expanded(
                child: Text(
                  expeditorLabel('Объём остатка', 'Qoldiq obyomi'),
                  style: TzText.labelMd,
                ),
              ),
              Text(
                '${volume.remainingVolumeM3.toStringAsFixed(2)} m³ • '
                '${volume.remainingWeightKg.toStringAsFixed(0)} ${expeditorLabel('кг', 'kg')}',
                style: TzText.monoMd.copyWith(color: TzColors.primary),
              ),
            ],
          ),
          const SizedBox(height: TzSpace.sm),
          ClipRRect(
            borderRadius: BorderRadius.circular(TzRadius.full),
            child: LinearProgressIndicator(
              value: ratio,
              minHeight: 8,
              color: TzColors.primary,
              backgroundColor: TzColors.surfaceContainer,
            ),
          ),
          const SizedBox(height: TzSpace.sm),
          Row(
            children: [
              Expanded(
                child: Text(
                  '${expeditorLabel('Всего загружено', 'Jami yuklangan')}: '
                  '${volume.loadedVolumeM3.toStringAsFixed(2)} m³ '
                  '(${volume.loadedWeightKg.toStringAsFixed(0)} ${expeditorLabel('кг', 'kg')})',
                  style: muted,
                ),
              ),
              Text(
                expeditorLabel('Осталось $pct%', '$pct% qoldi'),
                style: TzText.labelSm.copyWith(color: TzColors.onSurfaceVariant),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _CategoryAccordion extends StatefulWidget {
  final StockCategoryGroup group;
  const _CategoryAccordion({required this.group});

  @override
  State<_CategoryAccordion> createState() => _CategoryAccordionState();
}

class _CategoryAccordionState extends State<_CategoryAccordion> {
  bool _open = true;

  @override
  Widget build(BuildContext context) {
    final g = widget.group;
    final summary = [
      '${g.products.length} ${expeditorLabel('вид', 'ta tur')}',
      _qty(g.remainingQty),
      if (g.volumeM3 > 0) '${g.volumeM3.toStringAsFixed(2)} m³',
    ].join(' • ');
    return Material(
      color: TzColors.surfaceLowest,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(TzRadius.lg),
        side: const BorderSide(color: TzColors.outlineVariant),
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          InkWell(
            onTap: () => setState(() => _open = !_open),
            child: Padding(
              padding: const EdgeInsets.all(TzSpace.lg),
              child: Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(g.category, style: TzText.titleMd),
                        Text(
                          summary,
                          style: TzText.bodySm.copyWith(
                            color: TzColors.onSurfaceVariant,
                          ),
                        ),
                      ],
                    ),
                  ),
                  AnimatedRotation(
                    turns: _open ? 0.5 : 0,
                    duration: const Duration(milliseconds: 150),
                    child: const Icon(
                      Icons.expand_more,
                      size: 22,
                      color: TzColors.onSurfaceVariant,
                    ),
                  ),
                ],
              ),
            ),
          ),
          if (_open)
            Container(
              padding: const EdgeInsets.fromLTRB(
                TzSpace.lg,
                0,
                TzSpace.lg,
                TzSpace.lg,
              ),
              decoration: const BoxDecoration(
                border: Border(top: BorderSide(color: TzColors.outlineVariant)),
              ),
              child: Column(
                children: [
                  for (var i = 0; i < g.products.length; i++)
                    _StockProductRow(
                      product: g.products[i],
                      divider: i > 0,
                      last: i == g.products.length - 1,
                    ),
                ],
              ),
            ),
        ],
      ),
    );
  }
}

class _StockProductRow extends StatelessWidget {
  final Map<String, dynamic> product;
  final bool divider;
  final bool last;

  const _StockProductRow({
    required this.product,
    required this.divider,
    required this.last,
  });

  @override
  Widget build(BuildContext context) {
    final name = (product['name']?.toString() ?? '').trim();
    final code = product['code']?.toString() ?? '';
    final title = name.isNotEmpty ? name : (code.isNotEmpty ? code : '—');
    final vol = (product['volume_m3'] as num?)?.toDouble();
    final rem = (product['remaining_qty'] as num?) ?? 0;
    final subtitle = [
      '${expeditorLabel('Загружено', 'Yuklangan')}: ${_qty(product['loaded_qty'] as num?)}',
      '${expeditorLabel('Доставлено', 'Yetkazildi')}: ${_qty(product['delivered_qty'] as num?)}',
      if (vol != null && vol > 0) '${(vol * rem.toDouble()).toStringAsFixed(2)} m³',
    ].join(' • ');
    return Container(
      padding: EdgeInsets.only(top: 12, bottom: last ? 0 : 12),
      decoration: divider
          ? const BoxDecoration(
              border: Border(top: BorderSide(color: TzColors.outlineVariant)),
            )
          : null,
      child: Row(
        children: [
          const TzThumbPlaceholder(),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TzText.labelLg,
                ),
                Text(
                  subtitle,
                  style: TzText.bodySm.copyWith(color: TzColors.onSurfaceVariant),
                ),
              ],
            ),
          ),
          const SizedBox(width: TzSpace.sm),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
            decoration: tzPill(TzColors.secondaryContainer),
            child: Text(
              _qty(rem),
              style: TzText.monoSm.copyWith(color: TzColors.onSecondaryContainer),
            ),
          ),
        ],
      ),
    );
  }
}
