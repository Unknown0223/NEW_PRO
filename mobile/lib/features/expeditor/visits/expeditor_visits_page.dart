import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/config/app_product.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/ui/agent_ui.dart';
import '../../../core/ui/agent_ui_extended.dart';
import '../expeditor_providers.dart';
import '../shared/balance_by_agent_sheet.dart';
import '../shared/expeditor_list_search.pure.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shell/expeditor_drawer.dart';
import 'expeditor_visit_cards.dart';
import 'expeditor_visits_tezyuk.dart';

class ExpeditorVisitsPage extends ConsumerStatefulWidget {
  const ExpeditorVisitsPage({super.key});

  @override
  ConsumerState<ExpeditorVisitsPage> createState() =>
      _ExpeditorVisitsPageState();
}

class _ExpeditorVisitsPageState extends ConsumerState<ExpeditorVisitsPage>
    with SingleTickerProviderStateMixin {
  late final TabController _tabs = TabController(length: 3, vsync: this);
  final _tabKeys = ['active', 'completed', 'routes'];
  bool _searchOpen = false;
  String _search = '';
  final _searchCtrl = TextEditingController();

  @override
  void dispose() {
    _tabs.dispose();
    _searchCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (useTezyukExpeditorUi) {
      return const ExpeditorVisitsTezyukView();
    }

    final tab = _tabKeys[_tabs.index];
    final visits = ref.watch(expeditorVisitsProvider(tab));

    return Scaffold(
      backgroundColor: AppColors.background,
      drawer: const ExpeditorDrawer(),
      appBar: AppBar(
        title: _searchOpen
            ? TextField(
                controller: _searchCtrl,
                autofocus: true,
                decoration: InputDecoration(
                  hintText: expeditorLabel('Поиск…', 'Qidirish…'),
                  border: InputBorder.none,
                ),
                onChanged: (v) => setState(() => _search = v),
              )
            : Text(expeditorLabel('Визиты', 'Tashriflar')),
        actions: [
          IconButton(
            icon: Icon(_searchOpen ? Icons.close : Icons.search),
            onPressed: () => setState(() {
              _searchOpen = !_searchOpen;
              if (!_searchOpen) {
                _searchCtrl.clear();
                _search = '';
              }
            }),
          ),
          IconButton(
            icon: const Icon(Icons.map_outlined),
            onPressed: () => _openMap(visits.valueOrNull ?? const []),
          ),
        ],
        bottom: TabBar(
          controller: _tabs,
          onTap: (_) => setState(() {}),
          labelColor: AppColors.expeditorAccent,
          unselectedLabelColor: AppColors.textSecondary,
          indicatorColor: AppColors.expeditorAccent,
          tabs: [
            Tab(text: expeditorLabel('Активные', 'Faol')),
            Tab(text: expeditorLabel('Завершено', 'Yakunlandi')),
            Tab(text: expeditorLabel('Маршрут', 'Yo\'nalish')),
          ],
        ),
      ),
      body: visits.when(
        data: (all) {
          final rows = searchExpeditorVisitRows(all, _search);
          if (rows.isEmpty) {
            return RefreshIndicator(
              color: AppColors.expeditorAccent,
              onRefresh: () async =>
                  ref.invalidate(expeditorVisitsProvider(tab)),
              child: ListView(
                physics: const AlwaysScrollableScrollPhysics(),
                children: [
                  SizedBox(
                    height: MediaQuery.sizeOf(context).height * 0.55,
                    child: AgentEmptyState.fill(
                      message: expeditorLabel(
                        'Пока здесь пусто',
                        'Hozircha bo\'sh',
                      ),
                    ),
                  ),
                ],
              ),
            );
          }
          return RefreshIndicator(
            color: AppColors.expeditorAccent,
            onRefresh: () async => ref.invalidate(expeditorVisitsProvider(tab)),
            child: ListView.separated(
              padding: const EdgeInsets.fromLTRB(12, 12, 12, 100),
              itemCount: rows.length,
              separatorBuilder: (_, __) => const SizedBox(height: 10),
              itemBuilder: (_, i) {
                final r = rows[i];
                if (tab == 'routes') {
                  return ExpeditorVisitCard(
                    row: r,
                    seq: r['seq'] as int? ?? i + 1,
                    onTap: () => _openVisit(r),
                  );
                }
                return ExpeditorClientVisitCard(
                  row: r,
                  completed: tab == 'completed',
                  onTap: () => _openVisit(r, readOnly: tab == 'completed'),
                  onBalanceTap: () => _showBalanceSheet(r),
                );
              },
            ),
          );
        },
        loading: () => const Center(
          child: CircularProgressIndicator(color: AppColors.expeditorAccent),
        ),
        error: (e, _) => Center(
          child: Text(expeditorLabel('Ошибка: $e', 'Xatolik: $e')),
        ),
      ),
    );
  }

  void _openMap(List<Map<String, dynamic>> rows) {
    final withCoords = rows
        .where(
          (r) =>
              (r['latitude'] as num?) != null &&
              (r['longitude'] as num?) != null &&
              ((r['latitude'] as num?) != 0 || (r['longitude'] as num?) != 0),
        )
        .toList();
    if (withCoords.isEmpty) {
      showAgentToast(
        context,
        expeditorLabel('Нет точек с координатами', 'Koordinatali nuqta yo\'q'),
      );
      return;
    }
    context.push('/exp-visits-map', extra: withCoords);
  }

  void _openVisit(Map<String, dynamic> v, {bool readOnly = false}) {
    final clientId = v['client_id'] as int?;
    if (clientId != null) {
      final extra = {...v, if (readOnly) 'readonly': true};
      context.push('/exp-client/$clientId', extra: extra);
      return;
    }
    final oid = v['order_id'] as int?;
    if (oid != null) context.push('/deliveries/$oid');
  }

  void _showBalanceSheet(Map<String, dynamic> v) {
    final clientId = v['client_id'] as int?;
    final fallback = (v['balance'] as num?)?.toDouble() ?? 0;
    showBalanceByAgentSheet(
      context,
      clientId: clientId,
      fallbackTotal: fallback,
    );
  }
}