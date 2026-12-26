import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';

import '../../../core/auth/session.dart';
import '../config/expeditor_config_enforcement.dart';
import '../expeditor_providers.dart';
import '../payments/expeditor_returned_payments_banner.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';
import '../shell/expeditor_drawer.dart';
import '../sync/expeditor_sync_provider.dart';
import 'expeditor_home_model.dart';
import 'expeditor_home_sheets.dart';
import 'expeditor_sync_sheet.dart';
import 'tezyuk_home_header.dart';
import 'tezyuk_home_report.dart';
import 'tezyuk_home_route_cards.dart';
import 'tezyuk_home_sections.dart';

Future<void> _openSync(BuildContext context, WidgetRef ref) async {
  final full = await ExpeditorSyncSheet.show(context);
  if (full == null || !context.mounted) return;
  final notifier = ref.read(expeditorSyncProvider.notifier);
  if (notifier.isRunning) return;
  unawaited(notifier.run(full: full));
}

/// Stitch `kuryer_bosh_ekrani` — TezYuk only.
class TezyukHomePage extends ConsumerWidget {
  const TezyukHomePage({super.key});

  String _clock(String? iso) {
    final dt = iso == null || iso.isEmpty
        ? DateTime.now()
        : (DateTime.tryParse(iso)?.toLocal() ?? DateTime.now());
    return DateFormat('HH:mm:ss').format(dt);
  }

  Widget _appBar(BuildContext context, WidgetRef ref, String syncLabel) {
    return SliverAppBar(
      pinned: true,
      automaticallyImplyLeading: false,
      toolbarHeight: 68,
      titleSpacing: TzSpace.page,
      backgroundColor: TzColors.background,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
      scrolledUnderElevation: 0,
      shape: const Border(
        bottom: BorderSide(color: TzColors.outlineVariant),
      ),
      title: Builder(
        builder: (ctx) => TezyukHomeHeader(
          syncLabel: syncLabel,
          onMenu: () => Scaffold.of(ctx).openDrawer(),
          onSync: () => _openSync(context, ref),
        ),
      ),
      actions: const [SizedBox(width: TzSpace.page)],
    );
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final mobileConfig =
        ref.watch(sessionProvider.select((s) => s.mobileConfig));
    final policy = ExpeditorConfigPolicy.fromMobileConfig(mobileConfig);
    final dash = ref.watch(expeditorDashboardProvider);

    return Scaffold(
      backgroundColor: TzColors.background,
      drawer: const ExpeditorDrawer(),
      body: RefreshIndicator(
        color: TzColors.primary,
        onRefresh: () async {
          ref.invalidate(expeditorDashboardProvider);
          ref.invalidate(expeditorReturnedPaymentsProvider);
          await Future.wait([
            ref.read(expeditorDashboardProvider.future),
            ref.read(expeditorReturnedPaymentsProvider.future),
          ]);
        },
        child: dash.when(
          skipLoadingOnReload: true,
          loading: () => ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(
              TzSpace.page,
              TzSpace.lg,
              TzSpace.page,
              24,
            ),
            children: const [
              ExpeditorReturnedPaymentsBanner(),
              SizedBox(height: 180),
              Center(
                child: CircularProgressIndicator(color: TzColors.primary),
              ),
            ],
          ),
          error: (e, _) => ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(16, 24, 16, 24),
            children: [
              const ExpeditorReturnedPaymentsBanner(),
              Text(
                expeditorLabel('Главная', 'Bosh sahifa'),
                style: TzText.titleLg.copyWith(fontFamily: TzFonts.display),
              ),
              const SizedBox(height: TzSpace.md),
              Text(
                '${expeditorLabel('Не удалось загрузить. Потяните вниз, чтобы обновить.', 'Ma\'lumot yuklanmadi. Pastga tortib yangilang.')}\n$e',
                style: TzText.bodyMd.copyWith(color: TzColors.onSurfaceVariant),
              ),
            ],
          ),
          data: (d) {
            final daily =
                Map<String, dynamic>.from(d['daily_report'] as Map? ?? {});
            final plan = mapDailyPlan(daily);
            final payments =
                Map<String, dynamic>.from(d['payments'] as Map? ?? {});
            final pending = mapPaymentsPending(payments);
            final rows = (d['shipment_report'] as List?)?.cast<Map>() ?? [];
            final lines = mapShipmentLines(rows);
            final otmetka = mapHomeOtmetkaChip(
              d['attendance'] is Map
                  ? Map<String, dynamic>.from(d['attendance'] as Map)
                  : d['otmetka'] is Map
                      ? Map<String, dynamic>.from(d['otmetka'] as Map)
                      : null,
            );
            final nextStop = mapNextStop(
              d['next_stop'] is Map
                  ? Map<String, dynamic>.from(d['next_stop'] as Map)
                  : null,
            );
            final collected = mapCollectedMoney(d);
            final syncLabel = _clock(d['last_sync_at']?.toString());

            return CustomScrollView(
              physics: const AlwaysScrollableScrollPhysics(),
              slivers: [
                _appBar(context, ref, syncLabel),
                SliverPadding(
                  padding: const EdgeInsets.fromLTRB(
                    TzSpace.page,
                    TzSpace.lg,
                    TzSpace.page,
                    130,
                  ),
                  sliver: SliverList(
                    delegate: SliverChildListDelegate([
                      if (otmetka != null) ...[
                        TezyukOtmetkaStrip(
                          chip: otmetka,
                          onTap: () => context.push('/tabel'),
                        ),
                        const SizedBox(height: TzSpace.lg),
                      ],
                      const ExpeditorReturnedPaymentsBanner(),
                      TezyukDailyPlanHero(plan: plan),
                      const SizedBox(height: TzSpace.md),
                      TezyukMetricTiles(
                        collected: collected,
                        delivered: plan.visited,
                        remaining: plan.remaining,
                      ),
                      if (nextStop != null) ...[
                        const SizedBox(height: TzSpace.lg),
                        TezyukNextStopCard(stop: nextStop),
                      ],
                      if (policy.paymentsEnabled) ...[
                        const SizedBox(height: TzSpace.lg),
                        TezyukPaymentsCard(
                          pending: pending,
                          onOpen: () => showExpeditorPaymentsSheet(context),
                        ),
                      ],
                      const SizedBox(height: TzSpace.lg),
                      TezyukYuklarHisoboti(lines: lines),
                    ]),
                  ),
                ),
              ],
            );
          },
        ),
      ),
    );
  }
}
