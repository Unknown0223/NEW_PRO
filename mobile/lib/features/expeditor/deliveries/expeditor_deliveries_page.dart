import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config/app_product.dart';
import '../../../core/l10n/app_strings_ru.dart';
import '../../../core/navigation/pop_or_go_home.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/ui/agent_ui_extended.dart';
import '../expeditor_providers.dart';
import '../queue/tz_expeditor_header.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';
import '../shell/expeditor_drawer.dart';
import 'expeditor_stock_stitch.dart';
import 'expeditor_stock_summary.dart';

/// Stitch `mashinadagi_qoldiq`.
class ExpeditorDeliveriesPage extends ConsumerWidget {
  const ExpeditorDeliveriesPage({super.key});

  static String qty(num? v) {
    final d = (v ?? 0).toDouble();
    if (d == d.roundToDouble()) return d.toInt().toString();
    return d
        .toStringAsFixed(3)
        .replaceFirst(RegExp(r'0+$'), '')
        .replaceFirst(RegExp(r'\.$'), '');
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final stock = ref.watch(expeditorVehicleStockProvider);
    final accent = expeditorChromeAccent();
    final refreshTooltip = expeditorLabel('Обновить список', 'Ro\'yxatni yangilash');
    return Scaffold(
      backgroundColor: expeditorPageBackground(),
      appBar: useTezyukExpeditorUi
          ? TzPageHeader(
              leading: TzIconButton(
                icon: Icons.arrow_back,
                tooltip: expeditorLabel('Назад', 'Orqaga'),
                onTap: () => popOrGoHome(context),
              ),
              title: expeditorLabel('Остаток в машине', 'Mashinadagi qoldiq'),
              subtitle: Text(
                expeditorLabel('Товары на борту', 'Bortdagi joriy mahsulotlar'),
                style: TzText.labelSm.copyWith(color: TzColors.onSurfaceVariant),
              ),
              actions: [
                TzIconButton(
                  icon: Icons.refresh,
                  tooltip: refreshTooltip,
                  onTap: () => ref.invalidate(expeditorVehicleStockProvider),
                ),
              ],
            )
          : AppBar(
              title: Text(expeditorLabel('Остаток в машине', 'Mashinadagi qoldiq')),
              actions: [
                IconButton(
                  tooltip: refreshTooltip,
                  icon: const Icon(Icons.refresh),
                  onPressed: () => ref.invalidate(expeditorVehicleStockProvider),
                ),
              ],
            ),
      drawer: const ExpeditorDrawer(),
      body: stock.when(
        data: (data) {
          final products = (data['products'] as List?)
                  ?.map((e) => Map<String, dynamic>.from(e as Map))
                  .toList() ??
              [];
          final totals = Map<String, dynamic>.from(data['totals'] as Map? ?? {});
          if (products.isEmpty) {
            return RefreshIndicator(
              color: accent,
              onRefresh: () async =>
                  ref.invalidate(expeditorVehicleStockProvider),
              child: ListView(
                children: [
                  SizedBox(
                    height: MediaQuery.of(context).size.height * 0.7,
                    child: AgentEmptyState.fill(
                      message: useTezyukExpeditorUi
                          ? expeditorLabel(
                              'В машине нет остатка',
                              'Mashinada qoldiq yo\'q',
                            )
                          : S.emptyVehicleStock,
                    ),
                  ),
                ],
              ),
            );
          }
          if (!useTezyukExpeditorUi) {
            return _SalesDocStockList(products: products, totals: totals);
          }
          return TzStockList(
            products: products,
            totals: totals,
            onRefresh: () async =>
                ref.invalidate(expeditorVehicleStockProvider),
          );
        },
        loading: () => Center(child: CircularProgressIndicator(color: accent)),
        error: (e, _) => Center(
          child: Text(expeditorLabel('Ошибка: $e', 'Xatolik: $e')),
        ),
      ),
    );
  }
}

class _StockRow extends StatelessWidget {
  final Map<String, dynamic> product;
  const _StockRow({required this.product});

  @override
  Widget build(BuildContext context) {
    final name = (product['name']?.toString() ?? '').trim();
    final code = product['code']?.toString();
    final title = name.isNotEmpty
        ? name
        : ((code != null && code.isNotEmpty) ? code : '—');
    final vol = (product['volume_m3'] as num?)?.toDouble();
    final rem = (product['remaining_qty'] as num?) ?? 0;
    final subtitle = [
      '${expeditorLabel('Загружено', 'Yuklangan')}: ${ExpeditorDeliveriesPage.qty(product['loaded_qty'] as num?)}',
      '${expeditorLabel('Доставлено', 'Yetkazildi')}: ${ExpeditorDeliveriesPage.qty(product['delivered_qty'] as num?)}',
      if (vol != null && vol > 0)
        '${(vol * rem.toDouble()).toStringAsFixed(2)} m³',
    ].join(' · ');
    return ListTile(
      title: Text(title, style: const TextStyle(fontWeight: FontWeight.w700)),
      subtitle: Text(subtitle),
      trailing: Text(
        ExpeditorDeliveriesPage.qty(rem),
        style: TextStyle(
          fontWeight: FontWeight.w800,
          fontSize: 18,
          color: expeditorChromeAccent(),
        ),
      ),
    );
  }
}

class _SalesDocStockList extends StatelessWidget {
  final List<Map<String, dynamic>> products;
  final Map<String, dynamic> totals;
  const _SalesDocStockList({required this.products, required this.totals});

  @override
  Widget build(BuildContext context) {
    return ListView.builder(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      itemCount: products.length + 1,
      itemBuilder: (ctx, i) {
        if (i == 0) {
          return _SummaryHeader(totals: totals, products: products);
        }
        return _StockRow(product: products[i - 1]);
      },
    );
  }
}

class _SummaryHeader extends StatelessWidget {
  final Map<String, dynamic> totals;
  final List<Map<String, dynamic>> products;
  const _SummaryHeader({required this.totals, required this.products});

  @override
  Widget build(BuildContext context) {
    final triad = stockTriadFromTotals(totals) ?? summarizeStock(products);
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
      decoration: expeditorListCardDecoration(radius: 12),
      child: Row(
        children: [
          _Metric(
            label: expeditorLabel('Загружено', 'Yuklangan'),
            value: ExpeditorDeliveriesPage.qty(triad.loaded),
          ),
          _divider(),
          _Metric(
            label: expeditorLabel('Доставлено', 'Yetkazildi'),
            value: ExpeditorDeliveriesPage.qty(triad.delivered),
          ),
          _divider(),
          _Metric(
            label: expeditorLabel('Осталось', 'Qoldi'),
            value: ExpeditorDeliveriesPage.qty(triad.remaining),
            accent: true,
          ),
        ],
      ),
    );
  }

  Widget _divider() => Container(
        width: 1,
        height: 34,
        margin: const EdgeInsets.symmetric(horizontal: 8),
        color: AppColors.textSecondary.withValues(alpha: 0.18),
      );
}

class _Metric extends StatelessWidget {
  final String label;
  final String value;
  final bool accent;
  const _Metric({required this.label, required this.value, this.accent = false});

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: Column(
        children: [
          Text(
            value,
            style: TextStyle(
              fontWeight: FontWeight.w800,
              fontSize: 18,
              color: accent ? expeditorChromeAccent() : AppColors.textPrimary,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            label,
            style: const TextStyle(fontSize: 11, color: AppColors.textSecondary),
          ),
        ],
      ),
    );
  }
}
