import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/api/mobile_api.dart';
import '../../../core/auth/session.dart';
import '../../../core/config/mobile_config.dart';
import '../../../core/config/mobile_config_policy.dart';
import '../../../core/config/sync_policy_provider.dart';
import '../../../core/database/app_database.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/time/work_region_time.dart';
import '../../auth/auth_provider.dart';
import '../../../core/l10n/app_strings_ru.dart';
import '../../../core/ui/agent_ui.dart';
import '../../../core/ui/agent_ui_extended.dart';
import '../misc/agent_notifications_page.dart';
import '../shell/agent_app_bar.dart';
import '../sync/sync_bottom_sheet.dart';
import '../visits/visit_stats_helper.dart';
import '../../../core/sync/sync_data_refresh.dart';
import 'agent_dashboard_provider.dart';
import 'home_orders_sum.dart';
import 'home_visit_metrics_provider.dart';
import 'last_created_order_banner.dart';
import 'sync_count_provider.dart';
import 'sync_window_denied_banner.dart';
import '../../cover/cover_active_banner.dart';
import '../../ai/ai_entry_button.dart';

String planDashboardLine(AgentDashboardResult dash, String? planVersion) {
  final base =
      'Reja: ${dash.planSum.toStringAsFixed(0)} · Buyurtma: ${dash.ordersSumToday.toStringAsFixed(0)}';
  final v = planVersion?.trim();
  if (v == null || v.isEmpty) return base;
  return '$base · v$v';
}

final localTodayOrdersSumProvider = FutureProvider<double>((ref) async {
  final orders = await AppDatabase().getOrders();
  return localOrdersSumToday(orders, workRegionNow());
});

final homeStatsProvider = FutureProvider<Map<String, int>>((ref) async {
  final db = AppDatabase();
  return {
    'clients': await db.clientCount(),
    'products': await db.productCount(),
    'orders': await db.orderCount(),
    'pending': await db.pendingCount(),
    'pending_photos': await db.pendingPhotoReportCount(),
  };
});

class AgentHomePage extends ConsumerStatefulWidget {
  const AgentHomePage({super.key});

  @override
  ConsumerState<AgentHomePage> createState() => _AgentHomePageState();
}

class _AgentHomePageState extends ConsumerState<AgentHomePage> {
  Timer? _syncPolicyPoll;
  Timer? _syncDeniedHide;
  bool _showSyncDeniedBanner = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      refreshVisitStatsProviders(ref.invalidate);
      unawaited(_refreshSyncConfigOnOpen());
      _fixStaleClientCatalog();
    });
  }

  @override
  void dispose() {
    _syncPolicyPoll?.cancel();
    _syncDeniedHide?.cancel();
    super.dispose();
  }

  void _dismissSyncDeniedBanner() {
    _syncDeniedHide?.cancel();
    _syncDeniedHide = null;
    if (!mounted) return;
    if (_showSyncDeniedBanner) setState(() => _showSyncDeniedBanner = false);
  }

  /// Oyna tashqarida urinish — vaqtinchalik banner (yopiladi; qayta urinishda yana).
  void _revealSyncDeniedBanner() {
    _syncDeniedHide?.cancel();
    if (!mounted) return;
    setState(() => _showSyncDeniedBanner = true);
    _syncDeniedHide =
        Timer(const Duration(seconds: 8), _dismissSyncDeniedBanner);
  }

  Future<void> _refreshSyncConfigOnOpen() async {
    await ref.read(authStateProvider.notifier).refreshMobileConfig();
    if (!mounted) return;
    _ensureSyncPolicyPoll();
  }

  void _ensureSyncPolicyPoll() {
    final allowed = ref.read(syncPolicyProvider).allowed;
    if (allowed) {
      _syncPolicyPoll?.cancel();
      _syncPolicyPoll = null;
      return;
    }
    if (_syncPolicyPoll != null) return;
    _syncPolicyPoll = Timer.periodic(const Duration(seconds: 45), (_) async {
      if (!mounted) return;
      await ref.read(authStateProvider.notifier).refreshMobileConfig();
      if (!mounted) return;
      if (ref.read(syncPolicyProvider).allowed) {
        _syncPolicyPoll?.cancel();
        _syncPolicyPoll = null;
        setState(() {});
      }
    });
  }

  void _showSyncDeniedFeedback(
      SyncPolicyEvaluation policy, SyncConfig syncCfg) {
    if (isOutsideSyncWindowDenial(syncCfg)) {
      _revealSyncDeniedBanner();
      return;
    }
    _dismissSyncDeniedBanner();
    final msg = policy.denialMessage;
    if (msg == null || msg.isEmpty || !mounted) return;
    showAgentToast(context, msg, accentColor: AppColors.warning);
  }

  Future<void> _tryRefreshAndOpenSync() async {
    final policy = await ref
        .read(authStateProvider.notifier)
        .refreshConfigAndEvaluateSyncPolicy();
    if (!mounted) return;
    if (policy.allowed) {
      _dismissSyncDeniedBanner();
      if (!context.mounted) return;
      await SyncBottomSheet.show(context);
      return;
    }
    if (!context.mounted) return;
    final syncCfg =
        ref.read(sessionProvider).mobileConfig?.sync ?? const SyncConfig();
    _showSyncDeniedFeedback(policy, syncCfg);
  }

  Future<void> _fixStaleClientCatalog() async {
    if (ref.read(sessionProvider).user?.role != 'agent') return;
    final syncCfg =
        ref.read(sessionProvider).mobileConfig?.sync ?? const SyncConfig();
    if (!evaluateSyncPolicy(syncCfg).allowed) return;
    final db = AppDatabase();
    if (!await db.needsFullClientCatalogResync()) return;

    // Bir kunda bir marta majburiy katalog — har home ochilishda to‘liq sync emas.
    const cooldownKey = 'client_catalog_force_attempt_at';
    final lastRaw = await db.getSyncMeta(cooldownKey);
    final lastAt = DateTime.tryParse(lastRaw ?? '');
    if (lastAt != null &&
        DateTime.now().toUtc().difference(lastAt.toUtc()) <
            const Duration(hours: 12)) {
      return;
    }
    await db.setSyncMeta(cooldownKey, DateTime.now().toUtc().toIso8601String());

    final r = await ref.read(authStateProvider.notifier).resync(
          full: false,
          forceClientCatalog: true,
        );
    if (mounted && r.ok) {
      invalidateSyncedData(ref.invalidate);
    }
  }

  String _formatSync(String? iso) => formatWorkRegionDateTime(iso);

  @override
  Widget build(BuildContext context) {
    ref.listen<SyncPolicyEvaluation>(syncPolicyProvider, (previous, next) {
      if (!next.allowed) {
        _ensureSyncPolicyPoll();
      } else {
        _syncPolicyPoll?.cancel();
        _syncPolicyPoll = null;
      }
    });

    final session = ref.watch(sessionProvider);
    final statsAsync = ref.watch(homeStatsProvider);
    final dashAsync = ref.watch(agentDashboardProvider);
    final metricsAsync = ref.watch(homeVisitMetricsProvider);
    final createdBanner = ref.watch(lastCreatedOrderBannerProvider);
    final dash = dashAsync.valueOrNull;
    final metrics = metricsAsync.valueOrNull;
    final showPlan = session.mobileConfig?.outlet.showPlanInReports ?? false;
    final performance = (metrics != null && metrics.total > 0)
        ? metrics.onRoute / metrics.total
        : 0.0;
    final syncCfg = session.mobileConfig?.sync ?? const SyncConfig();
    final syncCountAsync = ref.watch(syncCountTodayProvider);
    final mustSync = syncCountAsync.maybeWhen(
      data: (n) => needsMandatorySync(syncCfg, n),
      orElse: () => false,
    );
    final syncPolicy = evaluateSyncPolicy(syncCfg);
    final syncAllowed = syncPolicy.allowed;

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AgentAppBar(
        title: S.home,
        useShellDrawer: true,
        actions: [
          const AiEntryButton(),
          const AgentNotificationsBell(),
          AgentIconButton(
            icon: Icons.map_outlined,
            onPressed: () => context.go('/map'),
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () async {
          await ref.read(authStateProvider.notifier).refreshMobileConfig();
          final freshCfg = ref.read(sessionProvider).mobileConfig?.sync ??
              const SyncConfig();
          final policy = evaluateSyncPolicy(freshCfg);
          if (!policy.allowed) {
            if (!context.mounted) return;
            _showSyncDeniedFeedback(policy, freshCfg);
            return;
          }
          _dismissSyncDeniedBanner();
          final forceCatalog =
              await AppDatabase().needsFullClientCatalogResync();
          final r = await ref.read(authStateProvider.notifier).resync(
                full: false,
                forceClientCatalog: forceCatalog,
              );
          invalidateSyncedData(ref.invalidate);
          if (!context.mounted) return;
          if (!r.ok && r.error != null) {
            showAgentToast(context, r.error!, accentColor: AppColors.error);
          }
        },
        child: SingleChildScrollView(
          physics: const AlwaysScrollableScrollPhysics(),
          // Pastki nav + markaziy tugma ustiga chiqib ketmasin (shablon).
          padding: const EdgeInsets.fromLTRB(12, 12, 12, 140),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const CoverActiveBanner(),
              if (createdBanner != null)
                AgentSurfaceCard(
                  padding: const EdgeInsets.fromLTRB(12, 10, 8, 10),
                  margin: const EdgeInsets.only(bottom: 8),
                  child: Row(
                    children: [
                      Icon(
                        createdBanner.queued
                            ? Icons.schedule
                            : Icons.check_circle,
                        color: createdBanner.queued
                            ? AppColors.warning
                            : AppColors.success,
                        size: 22,
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: InkWell(
                          onTap: createdBanner.orderId == null
                              ? null
                              : () {
                                  final id = createdBanner.orderId!;
                                  ref
                                      .read(lastCreatedOrderBannerProvider
                                          .notifier)
                                      .state = null;
                                  context.push('/orders/detail/$id');
                                },
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                createdBanner.title,
                                style: AppTypography.bodySmall.copyWith(
                                  fontWeight: FontWeight.w800,
                                  color: AppColors.textTitle,
                                ),
                              ),
                              Text(
                                createdBanner.subtitle,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: AppTypography.caption
                                    .copyWith(color: AppColors.textMuted),
                              ),
                            ],
                          ),
                        ),
                      ),
                      IconButton(
                        tooltip: S.cancel,
                        onPressed: () {
                          ref
                              .read(lastCreatedOrderBannerProvider.notifier)
                              .state = null;
                        },
                        icon: const Icon(Icons.close,
                            size: 20, color: AppColors.textMuted),
                      ),
                    ],
                  ),
                ),
              if (mustSync)
                AgentSurfaceCard(
                  padding: const EdgeInsets.all(12),
                  margin: const EdgeInsets.only(bottom: 8),
                  child: InkWell(
                    onTap: syncAllowed
                        ? () => SyncBottomSheet.show(context)
                        : () => unawaited(_tryRefreshAndOpenSync()),
                    borderRadius: BorderRadius.circular(10),
                    child: Row(
                      children: [
                        const Icon(Icons.sync_problem,
                            color: AppColors.warning),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Text(
                            '${S.mandatorySync} ${syncCfg.mandatorySyncCount} (сегодня: ${syncCountAsync.valueOrNull ?? 0})',
                            style: AppTypography.bodySmall,
                          ),
                        ),
                        if (syncAllowed)
                          const Icon(Icons.chevron_right,
                              color: AppColors.textMuted, size: 20),
                      ],
                    ),
                  ),
                ),
              if (_showSyncDeniedBanner)
                SyncWindowDeniedBanner(
                  info: buildSyncWindowDeniedInfo(
                    syncCfg,
                    slotCode: session.user?.workSlotCode,
                  ),
                  onClose: _dismissSyncDeniedBanner,
                ),
              AgentSurfaceCard(
                padding: const EdgeInsets.all(12),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        const Icon(Icons.pie_chart_outline,
                            size: 24, color: AppColors.textPrimary),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            S.dailyReport,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: AppTypography.headlineSmall.copyWith(
                              fontSize: 20,
                              fontWeight: FontWeight.w800,
                              color: AppColors.textHeadline,
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),
                    Container(
                      padding: const EdgeInsets.fromLTRB(12, 8, 12, 12),
                      decoration: BoxDecoration(
                        color: AppColors.surfaceMuted,
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Column(
                        children: [
                          AgentProgressGauge(percent: performance),
                          if (showPlan && dash != null) ...[
                            const SizedBox(height: 8),
                            Text(
                              planDashboardLine(dash,
                                  session.mobileConfig?.outlet.planVersion),
                              style: AppTypography.bodySmall.copyWith(
                                fontSize: 14,
                                color: AppColors.textMenu,
                              ),
                              textAlign: TextAlign.center,
                            ),
                          ],
                          const SizedBox(height: 4),
                          Builder(
                            builder: (context) {
                              final visited = metrics?.onRoute ??
                                  metrics?.visited ??
                                  dash?.visitsToday ??
                                  0;
                              final total =
                                  metrics?.total ?? dash?.clientsCount ?? 0;
                              final left = metrics?.remainingOnRoute ??
                                  (total - visited).clamp(0, 999999);
                              final offRouteVisited = metrics?.offRoute ?? 0;
                              final offRouteRemaining =
                                  metrics?.remainingOffRoute ?? 0;
                              final dormantOnWeekday =
                                  metrics?.dormantOnWeekday ?? 0;
                              final todayWd = serverTodayWeekday();
                              final showOffRoute = total > 0 &&
                                  (offRouteVisited > 0 ||
                                      offRouteRemaining > 0);
                              return IntrinsicHeight(
                                child: Row(
                                  crossAxisAlignment:
                                      CrossAxisAlignment.stretch,
                                  children: [
                                    Expanded(
                                      child: AgentVisitMetric(
                                        positive: true,
                                        title: S.visited,
                                        main: '$visited / $total',
                                        showOnRouteSubRow: false,
                                        showOutsideSubRow: showOffRoute,
                                        outsideValue: '$offRouteVisited',
                                        extraLabel:
                                            S.dormantNotVisitedToday(todayWd),
                                        extraValue: '$dormantOnWeekday',
                                      ),
                                    ),
                                    const SizedBox(width: 4),
                                    Expanded(
                                      child: AgentVisitMetric(
                                        positive: false,
                                        title: S.remaining,
                                        main: '$left / $total',
                                        showOnRouteSubRow: false,
                                        showOutsideSubRow: showOffRoute,
                                        outsideLabel: S.remainingOffRoute,
                                        outsideValue: '$offRouteRemaining',
                                        extraLabel: S.dormantNotVisitedMonth,
                                        extraValue:
                                            '${metrics?.dormantUnique ?? 0}',
                                      ),
                                    ),
                                  ],
                                ),
                              );
                            },
                          ),
                          if (metrics?.noVisitsPlannedToday == true) ...[
                            const SizedBox(height: 8),
                            Text(
                              S.noVisitsPlannedToday,
                              textAlign: TextAlign.center,
                              style: AppTypography.caption.copyWith(
                                fontSize: 13,
                                color: AppColors.warning,
                              ),
                            ),
                          ] else if (metrics?.noVisitScheduleConfigured ==
                                  true &&
                              (statsAsync.valueOrNull?['clients'] ?? 0) >
                                  0) ...[
                            const SizedBox(height: 8),
                            Text(
                              S.noVisitScheduleHint,
                              textAlign: TextAlign.center,
                              style: AppTypography.caption.copyWith(
                                fontSize: 13,
                                color: AppColors.textMuted,
                              ),
                            ),
                          ],
                        ],
                      ),
                    ),
                    const SizedBox(height: 16),
                    statsAsync.when(
                      data: (s) => Column(
                        children: [
                          _infoRow(
                            S.unsyncedPhotos,
                            '${ref.watch(pendingPhotoCountProvider).valueOrNull ?? s['pending_photos'] ?? 0}',
                          ),
                          _infoRow(S.lastSync, _formatSync(session.lastSyncAt)),
                          _infoRow('Клиенты (лок.)', '${s['clients'] ?? 0}'),
                        ],
                      ),
                      loading: () => const Padding(
                        padding: EdgeInsets.all(8),
                        child: Center(
                            child: CircularProgressIndicator(strokeWidth: 2)),
                      ),
                      error: (_, __) => const SizedBox.shrink(),
                    ),
                    const SizedBox(height: 12),
                    AgentPrimaryButton(
                      label: S.sync,
                      height: 44,
                      onPressed: syncAllowed
                          ? () => SyncBottomSheet.show(context)
                          : () => unawaited(_tryRefreshAndOpenSync()),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 12),
              statsAsync.when(
                data: (s) => Row(
                  children: [
                    Expanded(
                      child: InkWell(
                        onTap: () => context.push('/orders'),
                        borderRadius: BorderRadius.circular(16),
                        child: AgentMiniSummary(
                          title: S.ordersSumToday,
                          value: () {
                            final sum = homeOrdersSumReady(
                              dashboardSum: dashAsync.hasValue
                                  ? dash!.ordersSumToday
                                  : null,
                              localTodaySum: ref
                                  .watch(localTodayOrdersSumProvider)
                                  .valueOrNull,
                            );
                            return sum == null ? '—' : homeOrdersSumLabel(sum);
                          }(),
                        ),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: AgentMiniSummary(
                        title: S.productsVolumeToday,
                        value: homeTodayProductVolumeLabel(
                          ref.watch(homeTodayOrdersProvider).valueOrNull,
                        ),
                      ),
                    ),
                  ],
                ),
                loading: () => const SizedBox(height: 72),
                error: (_, __) => const SizedBox.shrink(),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _infoRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 5),
      child: Row(
        children: [
          Expanded(
            child: Text(
              label,
              style: const TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.w600,
                  color: AppColors.textMenu),
            ),
          ),
          const SizedBox(width: 8),
          Flexible(
            child: Text(
              value,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              textAlign: TextAlign.end,
              style: const TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.w800,
                  color: AppColors.textPrimary),
            ),
          ),
        ],
      ),
    );
  }
}
