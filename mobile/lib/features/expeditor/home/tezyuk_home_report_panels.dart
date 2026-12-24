import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../agent/orders/order_create_models.dart' show formatMoneySpaced;
import '../expeditor_providers.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';

const _maxRows = 5;

class _ClientAgg {
  int count = 0;
  int delivered = 0;
  double amount = 0;
}

String _qty(num? v) {
  final n = v ?? 0;
  return n == n.roundToDouble() ? n.toInt().toString() : n.toStringAsFixed(1);
}

class TezyukReportPanelRow extends StatelessWidget {
  final String title;
  final String subtitle;
  final String value;
  final Color valueColor;
  final bool last;
  const TezyukReportPanelRow({
    super.key,
    required this.title,
    required this.subtitle,
    required this.value,
    required this.valueColor,
    required this.last,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: EdgeInsets.only(top: 10, bottom: last ? 0 : 10),
      decoration: last
          ? null
          : const BoxDecoration(
              border: Border(
                bottom: BorderSide(color: TzColors.outlineVariant),
              ),
            ),
      child: Row(
        children: [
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
                  style:
                      TzText.bodySm.copyWith(color: TzColors.onSurfaceVariant),
                ),
              ],
            ),
          ),
          const SizedBox(width: TzSpace.sm),
          Text(value, style: TzText.monoMd.copyWith(color: valueColor)),
        ],
      ),
    );
  }
}

class TezyukReportMore extends StatelessWidget {
  final VoidCallback onTap;
  const TezyukReportMore({super.key, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(top: TzSpace.sm),
      child: TextButton.icon(
        onPressed: onTap,
        iconAlignment: IconAlignment.end,
        style: TextButton.styleFrom(
          minimumSize: const Size(double.infinity, 44),
          foregroundColor: TzColors.primary,
          textStyle: TzText.labelMd,
        ),
        icon: const Icon(Icons.chevron_right, size: 18),
        label: Text(expeditorLabel('Посмотреть все', 'Barchasini ko\'rish')),
      ),
    );
  }
}

Widget _message(String text) => Padding(
      padding: const EdgeInsets.symmetric(vertical: 10),
      child: Text(
        text,
        style: TzText.bodyMd.copyWith(color: TzColors.onSurfaceVariant),
      ),
    );

Widget _loading() => const Padding(
      padding: EdgeInsets.symmetric(vertical: 16),
      child: Center(
        child: SizedBox(
          width: 22,
          height: 22,
          child: CircularProgressIndicator(
            strokeWidth: 2.5,
            color: TzColors.primary,
          ),
        ),
      ),
    );

String get _empty =>
    expeditorLabel('Нет данных отчёта', 'Hisobot ma\'lumoti yo\'q');

class TezyukReportClientsPanel extends ConsumerWidget {
  final VoidCallback onMore;
  const TezyukReportClientsPanel({super.key, required this.onMore});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return ref.watch(deliveriesProvider(null)).when(
          loading: _loading,
          error: (_, __) => _message(_empty),
          data: (rows) {
            final groups = <String, _ClientAgg>{};
            for (final r in rows) {
              final name =
                  (r['client_name'] ?? r['client'] ?? '—').toString();
              final amount = (r['total'] as num?)?.toDouble() ??
                  (r['amount'] as num?)?.toDouble() ??
                  (r['sum'] as num?)?.toDouble() ??
                  0;
              final g = groups.putIfAbsent(name, () => _ClientAgg());
              g.count += 1;
              g.amount += amount;
              if (r['status']?.toString() == 'delivered') g.delivered += 1;
            }
            if (groups.isEmpty) return _message(_empty);
            final list = groups.entries.toList()
              ..sort((a, b) => b.value.amount.compareTo(a.value.amount));
            final shown = list.take(_maxRows).toList();
            return Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                for (var i = 0; i < shown.length; i++)
                  TezyukReportPanelRow(
                    title: shown[i].key,
                    subtitle:
                        '${expeditorLabel('Доставлено', 'Yetkazildi')}: ${shown[i].value.delivered} / ${shown[i].value.count}',
                    value: formatMoneySpaced(shown[i].value.amount),
                    valueColor: TzColors.success,
                    last: i == shown.length - 1,
                  ),
                if (list.length > shown.length) TezyukReportMore(onTap: onMore),
              ],
            );
          },
        );
  }
}

class TezyukReportProductsPanel extends ConsumerWidget {
  final VoidCallback onMore;
  const TezyukReportProductsPanel({super.key, required this.onMore});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return ref.watch(expeditorVehicleStockProvider).when(
          loading: _loading,
          error: (_, __) => _message(_empty),
          data: (stock) {
            final products = ((stock['products'] as List?) ?? const [])
                .whereType<Map>()
                .map((e) => Map<String, dynamic>.from(e))
                .where((p) => (p['name']?.toString() ?? '').trim().isNotEmpty)
                .toList();
            if (products.isEmpty) return _message(_empty);
            final shown = products.take(_maxRows).toList();
            return Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                for (var i = 0; i < shown.length; i++)
                  TezyukReportPanelRow(
                    title: shown[i]['name'].toString().trim(),
                    subtitle:
                        '${expeditorLabel('Загружено', 'Yuklangan')}: ${_qty(shown[i]['loaded_qty'] as num?)} • ${expeditorLabel('Осталось', 'Qoldi')}: ${_qty(shown[i]['remaining_qty'] as num?)}',
                    value:
                        '${_qty(shown[i]['delivered_qty'] as num?)} ${expeditorLabel('шт', 'ta')}',
                    valueColor: TzColors.primary,
                    last: i == shown.length - 1,
                  ),
                if (products.length > shown.length)
                  TezyukReportMore(onTap: onMore),
              ],
            );
          },
        );
  }
}
