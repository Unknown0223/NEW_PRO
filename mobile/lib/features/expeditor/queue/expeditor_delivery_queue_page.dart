import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/config/app_product.dart';
import '../../../core/navigation/pop_or_go_home.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/ui/agent_ui.dart';
import '../../../core/ui/agent_ui_extended.dart';
import '../../agent/orders/order_create_models.dart' show formatMoneySpaced;
import '../expeditor_providers.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';
import '../shell/expeditor_drawer.dart';
import 'expeditor_delivery_queue_filter.dart';
import 'expeditor_queue_cards.dart';
import 'tz_expeditor_header.dart';
import 'tz_expeditor_ui.dart';

/// TezYuk — yetkazish navbati (stock `/deliveries` dan alohida).
class ExpeditorDeliveryQueuePage extends ConsumerStatefulWidget {
  const ExpeditorDeliveryQueuePage({super.key});

  @override
  ConsumerState<ExpeditorDeliveryQueuePage> createState() =>
      _ExpeditorDeliveryQueuePageState();
}

class _ExpeditorDeliveryQueuePageState
    extends ConsumerState<ExpeditorDeliveryQueuePage>
    with SingleTickerProviderStateMixin {
  TabController? _salesDocTabs;
  int _tezyukChip = 0;

  static const _tabKeys = ['all', 'pending', 'delivered', 'return'];

  List<String> get _tezyukChipLabels => [
        expeditorLabel('Все', 'Hammasi'),
        expeditorLabel('К передаче', 'Topshirish kerak'),
        expeditorLabel('Доставлено', 'Yetkazildi'),
        expeditorLabel('Возврат', 'Qaytarish'),
      ];

  List<String> get _salesDocTabLabels => [
        expeditorLabel('Все', 'Hammasi'),
        expeditorLabel('Ожидает', 'Kutilmoqda'),
        expeditorLabel('Доставлено', 'Yetkazildi'),
        expeditorLabel('Возврат', 'Qaytarish'),
      ];

  @override
  void initState() {
    super.initState();
    if (!useTezyukExpeditorUi) {
      _salesDocTabs = TabController(length: 4, vsync: this);
    }
  }

  @override
  void dispose() {
    _salesDocTabs?.dispose();
    super.dispose();
  }

  String get _tabKey {
    if (useTezyukExpeditorUi) {
      return _tabKeys[_tezyukChip.clamp(0, _tabKeys.length - 1)];
    }
    final idx = _salesDocTabs?.index ?? 0;
    return _tabKeys[idx.clamp(0, _tabKeys.length - 1)];
  }

  Widget _tezyukScaffold(AsyncValue<List<Map<String, dynamic>>> async) {
    return Scaffold(
      backgroundColor: TzColors.background,
      drawer: const ExpeditorDrawer(),
      appBar: TzPageHeader(
        leading: Builder(
          builder: (ctx) => ctx.canPop()
              ? TzIconButton(
                  icon: Icons.arrow_back,
                  tooltip: MaterialLocalizations.of(ctx).backButtonTooltip,
                  onTap: () => popOrGoHome(ctx),
                )
              : TzIconButton(
                  icon: Icons.menu,
                  tooltip: expeditorLabel('Профиль и меню', 'Profil va menyu'),
                  onTap: () => Scaffold.of(ctx).openDrawer(),
                ),
        ),
        title: expeditorLabel('Доставка', 'Yetkazish'),
        subtitle: const TzLiveClock(),
        actions: const [TzNotificationsButton()],
      ),
      body: async.when(
        loading: () => const Center(
          child: CircularProgressIndicator(color: TzColors.primary),
        ),
        error: (e, _) => Center(
          child: Text(expeditorLabel('Ошибка: $e', 'Xatolik: $e')),
        ),
        data: (list) {
          final all = list.map((e) => Map<String, dynamic>.from(e)).toList();
          final rows = filterQueueRows(all, _tabKey);
          final unfinished =
              ref.watch(expeditorVisitsProvider('unfinished')).valueOrNull;
          final drafts = unfinished?.length ?? 0;
          final firstPending = rows.indexWhere(
            (r) => filterQueueRows([r], 'pending').isNotEmpty,
          );
          return RefreshIndicator(
            color: TzColors.primary,
            onRefresh: () async => ref.invalidate(deliveriesProvider(null)),
            child: ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              padding: const EdgeInsets.fromLTRB(
                TzSpace.page,
                TzSpace.lg,
                TzSpace.page,
                TzSpace.xl,
              ),
              children: [
                QueueSummaryStrip(rows: all),
                if (drafts > 0) ...[
                  const SizedBox(height: TzSpace.lg),
                  QueueChornovikBanner(
                    count: drafts,
                    onTap: () => context.push('/exp-unfinished'),
                  ),
                ],
                const SizedBox(height: TzSpace.lg),
                TzPillChips(
                  labels: _tezyukChipLabels,
                  selectedIndex: _tezyukChip,
                  onSelected: (i) => setState(() => _tezyukChip = i),
                ),
                const SizedBox(height: TzSpace.lg),
                if (rows.isEmpty)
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
                for (var i = 0; i < rows.length; i++) ...[
                  if (i > 0) const SizedBox(height: TzSpace.md),
                  QueueOrderCard(
                    row: rows[i],
                    primaryAction: i == firstPending,
                    onOpen: _openFor(rows[i]),
                  ),
                ],
              ],
            ),
          );
        },
      ),
    );
  }

  VoidCallback? _openFor(Map<String, dynamic> o) {
    final id = o['id'] as int? ?? 0;
    return id > 0 ? () => context.push('/deliveries/$id') : null;
  }

  @override
  Widget build(BuildContext context) {
    final async = ref.watch(deliveriesProvider(null));
    if (useTezyukExpeditorUi) return _tezyukScaffold(async);

    return Scaffold(
      backgroundColor: AppColors.background,
      drawer: const ExpeditorDrawer(),
      appBar: AppBar(
        leading: appBarBackLeading(context),
        title: Text(expeditorLabel('Доставка', 'Yetkazish')),
        bottom: TabBar(
          controller: _salesDocTabs,
          onTap: (_) => setState(() {}),
          labelColor: AppColors.expeditorAccent,
          unselectedLabelColor: AppColors.textSecondary,
          tabs: [
            for (final l in _salesDocTabLabels) Tab(text: l),
          ],
        ),
      ),
      body: async.when(
        loading: () => const Center(
          child: CircularProgressIndicator(color: AppColors.expeditorAccent),
        ),
        error: (e, _) => Center(
          child: Text(expeditorLabel('Ошибка: $e', 'Xatolik: $e')),
        ),
        data: (list) {
          final rows = filterQueueRows(
            list.map((e) => Map<String, dynamic>.from(e)).toList(),
            _tabKey,
          );
          if (rows.isEmpty) {
            return AgentEmptyState.fill(
              message: expeditorLabel('Пока здесь пусто', 'Hozircha bo\'sh'),
            );
          }
          return ListView.separated(
            padding: const EdgeInsets.all(12),
            itemCount: rows.length,
            separatorBuilder: (_, __) => const SizedBox(height: 8),
            itemBuilder: (_, i) {
              final o = rows[i];
              final id = o['id'] as int? ?? 0;
              final status = o['status']?.toString() ?? '';
              final sum =
                  formatMoneySpaced((o['total_sum'] as num?)?.toDouble() ?? 0);
              return AgentSurfaceCard(
                child: ListTile(
                  onTap: _openFor(o),
                  title: Text(
                    '#${o['number'] ?? id} · ${o['client_name'] ?? '—'}',
                    style: const TextStyle(fontWeight: FontWeight.w700),
                  ),
                  subtitle: Text(_salesDocStatusLabel(status)),
                  trailing: Text(sum),
                ),
              );
            },
          );
        },
      ),
    );
  }

  static String _salesDocStatusLabel(String status) {
    switch (status.trim().toLowerCase()) {
      case 'new':
        return expeditorLabel('Новый', 'Yangi');
      case 'confirmed':
        return expeditorLabel('Подтверждён', 'Tasdiqlangan');
      case 'picking':
        return expeditorLabel('Комплектация', 'Yig\'ilmoqda');
      case 'delivering':
        return expeditorLabel('В доставке', 'Yetkazilmoqda');
      case 'delivered':
        return expeditorLabel('Доставлено', 'Yetkazildi');
      case 'returned':
        return expeditorLabel('Возвращено', 'Qaytarildi');
      case 'cancelled':
        return expeditorLabel('Отменён', 'Bekor qilindi');
      default:
        return status;
    }
  }
}
