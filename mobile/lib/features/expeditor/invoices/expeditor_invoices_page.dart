import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../expeditor_providers.dart';
import '../queue/tz_expeditor_header.dart';
import '../queue/tz_expeditor_ui.dart';
import '../shared/expeditor_history_filter.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';
import '../shell/expeditor_drawer.dart';
import 'expeditor_invoice_cards.dart';
import 'expeditor_invoices_filter.dart';

class ExpeditorInvoicesPage extends ConsumerStatefulWidget {
  const ExpeditorInvoicesPage({super.key});

  @override
  ConsumerState<ExpeditorInvoicesPage> createState() =>
      _ExpeditorInvoicesPageState();
}

class _ExpeditorInvoicesPageState extends ConsumerState<ExpeditorInvoicesPage> {
  int _tab = 0;
  InvoiceFilterState _filter = InvoiceFilterState.defaults();
  bool _showFilters = false;
  String _search = '';
  String _quick = 'all';
  final _searchCtrl = TextEditingController();

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  String get _docType => _tab == 0 ? 'shipping' : 'return';

  Future<void> _openAdvancedFilter() async {
    final warehouses = await ref.read(expeditorWarehousesProvider.future);
    if (!mounted) return;
    final next = await showInvoiceFilterSheet(
      context,
      current: _filter,
      warehouses: warehouses,
    );
    if (next != null && mounted) {
      setState(() {
        _filter = next;
        _showFilters = true;
      });
    }
  }

  String _advancedLabel() {
    final parts = <String>[];
    if (_filter.warehouseName != null) parts.add(_filter.warehouseName!);
    if (_filter.statuses.isNotEmpty) {
      parts.add(_filter.statuses.map(invoiceStatusLabel).join(', '));
    }
    return parts.isEmpty
        ? expeditorLabel('Склад · Статус', 'Ombor · Holat')
        : parts.join(' · ');
  }

  List<Map<String, dynamic>> _filterRows(List<Map<String, dynamic>> rows) {
    var out = _showFilters ? applyInvoiceFilters(rows, _filter) : rows;
    if (_search.trim().isNotEmpty) {
      final q = _search.trim().toLowerCase();
      out = out.where((d) {
        final id = d['id']?.toString().toLowerCase() ?? '';
        final wh = d['warehouse_name']?.toString().toLowerCase() ?? '';
        return id.contains(q) || wh.contains(q);
      }).toList();
    }
    return out;
  }

  Future<void> _refresh() async =>
      ref.invalidate(expeditorShipmentDocsProvider(_docType));

  @override
  Widget build(BuildContext context) {
    final docs = ref.watch(expeditorShipmentDocsProvider(_docType));
    final shipCount =
        ref.watch(expeditorShipmentDocsProvider('shipping')).valueOrNull?.length;
    final retCount =
        ref.watch(expeditorShipmentDocsProvider('return')).valueOrNull?.length;
    String tabLabel(String ru, String uz, int? n) =>
        expeditorLabel(ru, uz) + (n == null ? '' : ' ($n)');

    return Scaffold(
      backgroundColor: TzColors.background,
      drawer: const ExpeditorDrawer(),
      appBar: TzPageHeader(
        leading: Builder(
          builder: (ctx) => TzIconButton(
            icon: Icons.menu,
            tooltip: expeditorLabel('Профиль и меню', 'Profil va menyu'),
            onTap: () => Scaffold.of(ctx).openDrawer(),
          ),
        ),
        title: expeditorLabel('Накладные', 'Yukxatlar'),
        subtitle: const TzLiveClock(),
        actions: [
          _ReturnButton(onTap: () => context.push('/exp-return-by-order')),
          const TzNotificationsButton(),
        ],
      ),
      body: docs.when(
        loading: () => const Center(
          child: CircularProgressIndicator(color: TzColors.primary),
        ),
        error: (e, _) => Center(
          child: Text(expeditorLabel('Ошибка: $e', 'Xatolik: $e')),
        ),
        data: (rows) {
          final base = _filterRows(rows);
          final chips = invoiceQuickChips(base);
          final quick = chips.any((c) => c.key == _quick) ? _quick : 'all';
          final filtered = applyInvoiceQuickFilter(base, quick);
          return RefreshIndicator(
            color: TzColors.primary,
            onRefresh: _refresh,
            child: ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              padding: const EdgeInsets.fromLTRB(
                TzSpace.page,
                TzSpace.lg,
                TzSpace.page,
                TzSpace.xl,
              ),
              children: [
                _searchField(),
                const SizedBox(height: TzSpace.sm),
                InvoiceQuickChipGrid(
                  chips: chips,
                  rows: base,
                  selected: quick,
                  onSelected: (k) => setState(() => _quick = k),
                ),
                if (_showFilters) ..._advancedFilters(),
                const SizedBox(height: TzSpace.lg),
                InvoiceTypeTabs(
                  index: _tab,
                  labels: [
                    tabLabel('Отгрузочные', 'Yuklash', shipCount),
                    tabLabel('Возвратные', 'Qaytarish', retCount),
                  ],
                  onChanged: (i) => setState(() => _tab = i),
                ),
                const SizedBox(height: TzSpace.md),
                if (filtered.isEmpty)
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 48),
                    child: Text(
                      expeditorLabel('Пока здесь пусто', 'Hozircha bo\'sh'),
                      textAlign: TextAlign.center,
                      style: TzText.bodyMd.copyWith(
                        color: TzColors.onSurfaceVariant,
                      ),
                    ),
                  ),
                for (var i = 0; i < filtered.length; i++) ...[
                  if (i > 0) const SizedBox(height: TzSpace.md),
                  InvoiceStitchCard(
                    doc: filtered[i],
                    onTap: () => context.push('/invoices/${filtered[i]['id']}'),
                  ),
                ],
              ],
            ),
          );
        },
      ),
    );
  }

  Widget _searchField() {
    return SizedBox(
      height: 44,
      child: TextField(
        controller: _searchCtrl,
        onChanged: (v) => setState(() => _search = v),
        style: TzText.bodyMd,
        textAlignVertical: TextAlignVertical.center,
        decoration: InputDecoration(
          hintText: expeditorLabel(
            '№ накладной или склад...',
            'Yukxat № yoki ombor qidirish...',
          ),
          hintStyle: TzText.bodyMd.copyWith(color: TzColors.outline),
          prefixIcon: const Icon(
            Icons.search,
            size: 20,
            color: TzColors.onSurfaceVariant,
          ),
          suffixIcon: IconButton(
            tooltip: expeditorLabel('Фильтр', 'Filtr'),
            icon: Icon(
              _showFilters ? Icons.filter_list_off : Icons.tune,
              size: 20,
              color: _showFilters ? TzColors.primary : TzColors.onSurfaceVariant,
            ),
            onPressed: () => setState(() => _showFilters = !_showFilters),
          ),
          contentPadding: EdgeInsets.zero,
          filled: true,
          fillColor: TzColors.surfaceLowest,
          enabledBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(TzRadius.md),
            borderSide: const BorderSide(color: TzColors.outlineVariant),
          ),
          focusedBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(TzRadius.md),
            borderSide: const BorderSide(color: TzColors.primary),
          ),
        ),
      ),
    );
  }

  List<Widget> _advancedFilters() {
    return [
      const SizedBox(height: TzSpace.sm),
      HistoryFilterBar(
        range: _filter.dateRange,
        onPresetTap: () async {
          final r = await showHistoryPresetSheet(context);
          if (r != null && mounted) {
            setState(() => _filter = _filter.copyWith(dateRange: r));
          }
        },
        onRangeTap: () async {
          final r = await pickHistoryDateRange(context, current: _filter.dateRange);
          if (r != null && mounted) {
            setState(() => _filter = _filter.copyWith(dateRange: r));
          }
        },
        onReset: () => setState(() => _filter = InvoiceFilterState.defaults()),
      ),
      Row(
        children: [
          Expanded(
            child: TzActionButton(
              label: _advancedLabel(),
              icon: Icons.tune,
              filled: false,
              textStyle: TzText.labelMd,
              onTap: _openAdvancedFilter,
            ),
          ),
          if (_filter.hasAdvanced) ...[
            const SizedBox(width: TzSpace.sm),
            TzIconButton(
              icon: Icons.close,
              tooltip: expeditorLabel('Сбросить', 'Tozalash'),
              onTap: () => setState(
                () => _filter = _filter.copyWith(
                  clearWarehouse: true,
                  statuses: const {},
                ),
              ),
            ),
          ],
        ],
      ),
    ];
  }
}

class _ReturnButton extends StatelessWidget {
  final VoidCallback onTap;
  const _ReturnButton({required this.onTap});

  @override
  Widget build(BuildContext context) {
    return Material(
      color: TzColors.primary,
      borderRadius: BorderRadius.circular(TzRadius.md),
      child: InkWell(
        borderRadius: BorderRadius.circular(TzRadius.md),
        onTap: onTap,
        child: SizedBox(
          height: 44,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 12),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(Icons.add, size: 18, color: TzColors.onPrimary),
                const SizedBox(width: 4),
                Text(
                  expeditorLabel('Возврат', 'Qaytarish'),
                  style: TzText.labelMd.copyWith(color: TzColors.onPrimary),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
