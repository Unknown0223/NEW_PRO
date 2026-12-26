import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../agent/orders/order_create_models.dart' show formatMoneySpaced;
import '../home/expeditor_home_sheets.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';
import 'expeditor_home_model.dart';
import 'tezyuk_home_report_panels.dart';
import 'tezyuk_shipment_report_filter.dart';

class TezyukYuklarHisoboti extends StatefulWidget {
  final List<HomeShipmentLine> lines;
  const TezyukYuklarHisoboti({super.key, required this.lines});

  @override
  State<TezyukYuklarHisoboti> createState() => _TezyukYuklarHisobotiState();
}

class _TezyukYuklarHisobotiState extends State<TezyukYuklarHisoboti> {
  int _tab = 0;

  Color _dot(String key) {
    switch (key) {
      case 'delivered':
        return TzColors.success;
      case 'return':
        return TzColors.error;
      case 'shelf_return':
      case 'exchange_return':
        return TzColors.warning;
      default:
        return TzColors.primary;
    }
  }

  Color _sumColor(String key) {
    switch (key) {
      case 'return':
        return TzColors.error;
      case 'shelf_return':
      case 'exchange_return':
        return TzColors.warning;
      default:
        return TzColors.onSurface;
    }
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(TzSpace.lg),
      decoration: tzCard(),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  expeditorLabel('Отчёт по грузу', 'Yuklar hisoboti'),
                  style: TzText.titleMd,
                ),
              ),
              const SizedBox(width: TzSpace.sm),
              Text(
                expeditorLabel('Сегодня', 'Bugun'),
                style:
                    TzText.labelSm.copyWith(color: TzColors.onSurfaceVariant),
              ),
            ],
          ),
          const SizedBox(height: TzSpace.md),
          Container(
            padding: const EdgeInsets.all(TzSpace.xs),
            decoration: BoxDecoration(
              color: TzColors.surfaceContainer,
              borderRadius: BorderRadius.circular(TzRadius.md),
            ),
            child: Row(
              children: [
                _tabBtn(0, expeditorLabel('Общий', 'Umumiy')),
                const SizedBox(width: TzSpace.xs),
                _tabBtn(1, expeditorLabel('Клиенты', 'Mijozlar')),
                const SizedBox(width: TzSpace.xs),
                _tabBtn(2, expeditorLabel('Товары', 'Mahsulotlar')),
              ],
            ),
          ),
          const SizedBox(height: TzSpace.md),
          if (_tab == 0) ..._umumiy(),
          if (_tab == 1)
            TezyukReportClientsPanel(
              onMore: () => showExpeditorDeliveryByClientsSheet(context),
            ),
          if (_tab == 2)
            TezyukReportProductsPanel(
              onMore: () => context.go('/deliveries'),
            ),
        ],
      ),
    );
  }

  Widget _tabBtn(int i, String label) {
    final sel = _tab == i;
    final radius = BorderRadius.circular(TzRadius.sm);
    return Expanded(
      child: Material(
        color: sel ? TzColors.surfaceLowest : Colors.transparent,
        borderRadius: radius,
        child: InkWell(
          onTap: () => setState(() => _tab = i),
          borderRadius: radius,
          child: Padding(
            padding: const EdgeInsets.symmetric(
              vertical: TzSpace.sm,
              horizontal: TzSpace.sm,
            ),
            child: Text(
              label,
              textAlign: TextAlign.center,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TzText.labelMd.copyWith(
                color: sel ? TzColors.primary : TzColors.onSurfaceVariant,
              ),
            ),
          ),
        ),
      ),
    );
  }

  List<Widget> _umumiy() {
    final lines = filterVisibleShipmentLines(widget.lines);
    if (lines.isEmpty) {
      return [
        Padding(
          padding: const EdgeInsets.symmetric(vertical: 10),
          child: Text(
            expeditorLabel('Нет данных отчёта', 'Hisobot ma\'lumoti yo\'q'),
            style: TzText.bodyMd.copyWith(color: TzColors.onSurfaceVariant),
          ),
        ),
      ];
    }
    const tabular = [FontFeature.tabularFigures()];
    return [
      for (var i = 0; i < lines.length; i++)
        Container(
          padding: EdgeInsets.only(
            top: 10,
            bottom: i == lines.length - 1 ? 0 : 10,
          ),
          decoration: i == lines.length - 1
              ? null
              : const BoxDecoration(
                  border: Border(
                    bottom: BorderSide(color: TzColors.outlineVariant),
                  ),
                ),
          child: Row(
            children: [
              Container(
                width: 10,
                height: 10,
                decoration: BoxDecoration(
                  color: _dot(lines[i].key),
                  shape: BoxShape.circle,
                ),
              ),
              const SizedBox(width: TzSpace.sm),
              Expanded(child: Text(lines[i].label, style: TzText.bodyMd)),
              const SizedBox(width: TzSpace.sm),
              Column(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  Text(
                    '${formatMoneySpaced(lines[i].sum)} ${expeditorLabel('сум', 'so\'m')}',
                    style: TzText.labelLg.copyWith(
                      color: _sumColor(lines[i].key),
                      fontFeatures: tabular,
                    ),
                  ),
                  Text(
                    '${lines[i].qty} ${expeditorLabel('кор.', 'quti')}',
                    style: TzText.bodySm.copyWith(
                      color: TzColors.onSurfaceVariant,
                      fontFeatures: tabular,
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
    ];
  }
}
