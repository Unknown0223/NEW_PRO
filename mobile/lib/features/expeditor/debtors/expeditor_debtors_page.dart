import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';

import '../../../core/auth/session.dart';
import '../config/expeditor_config_enforcement.dart';
import '../expeditor_providers.dart';
import '../home/tezyuk_home_header.dart';
import '../payments/expeditor_payment_list_widgets.dart';
import '../payments/expeditor_returned_payments_banner.dart';
import '../payments/tezyuk_pay_chrome.dart';
import '../shared/expeditor_client_scope.dart';
import '../shared/expeditor_list_search.pure.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';
import '../shell/expeditor_drawer.dart';
import 'expeditor_debtor_card.dart';

/// «To'lovlar» — kassa balansi + To'lovlar / Qarzdorlar tablari.
class ExpeditorDebtorsPage extends ConsumerStatefulWidget {
  const ExpeditorDebtorsPage({super.key});

  @override
  ConsumerState<ExpeditorDebtorsPage> createState() =>
      _ExpeditorDebtorsPageState();
}

class _ExpeditorDebtorsPageState extends ConsumerState<ExpeditorDebtorsPage> {
  int _tab = 0;
  String _search = '';
  int _filter = 0;
  final _searchCtrl = TextEditingController();

  static const _filterKeys = ['all', 'overdue'];

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) ref.invalidate(expeditorReturnedPaymentsProvider);
    });
  }

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  String _clock(String? iso) {
    final dt = iso == null || iso.isEmpty
        ? DateTime.now()
        : (DateTime.tryParse(iso)?.toLocal() ?? DateTime.now());
    return DateFormat('HH:mm:ss').format(dt);
  }

  Future<void> _refresh() async {
    ref.invalidate(expeditorDebtorsProvider);
    ref.invalidate(expeditorPaymentsSummaryProvider('list'));
    ref.invalidate(expeditorReturnedPaymentsProvider);
  }

  PreferredSizeWidget _appBar(String? syncAt) => tzPayAppBar(
        leading: Builder(
          builder: (ctx) => TezyukSquareButton(
            tooltip: expeditorLabel('Профиль и меню', 'Profil va menyu'),
            icon: Icons.menu,
            onTap: () => Scaffold.of(ctx).openDrawer(),
          ),
        ),
        title: expeditorLabel('Оплаты', 'To\'lovlar'),
        subtitle: Row(
          children: [
            Container(
              width: 8,
              height: 8,
              decoration: const BoxDecoration(
                color: TzColors.success,
                shape: BoxShape.circle,
              ),
            ),
            const SizedBox(width: 6),
            Text(
              _clock(syncAt),
              style: TzText.monoMd.copyWith(color: TzColors.primary),
            ),
          ],
        ),
        actions: [
          SizedBox(
            height: 44,
            child: FilledButton.icon(
              style: FilledButton.styleFrom(
                minimumSize: const Size(0, 44),
                padding: const EdgeInsets.symmetric(horizontal: 12),
                textStyle: TzText.labelMd,
              ),
              onPressed: () => context.push('/payments'),
              icon: const Icon(Icons.add, size: 18),
              label: Text(expeditorLabel('Приход', 'Kirim')),
            ),
          ),
          const TezyukHomeBell(),
        ],
      );

  @override
  Widget build(BuildContext context) {
    final policy = ExpeditorConfigPolicy.fromMobileConfig(
      ref.watch(sessionProvider.select((s) => s.mobileConfig)),
    );
    final syncAt = ref
        .watch(expeditorDashboardProvider)
        .valueOrNull?['last_sync_at']
        ?.toString();

    if (!policy.acceptPaymentFromDebtors && !policy.acceptPaymentOnDelivery) {
      return Scaffold(
        backgroundColor: TzColors.background,
        drawer: const ExpeditorDrawer(),
        appBar: _appBar(syncAt),
        body: Center(
          child: Text(
            expeditorLabel(
              'Оплата отключена в конфигурации',
              'To\'lov konfiguratsiyada o\'chirilgan',
            ),
            style: TzText.bodyMd.copyWith(color: TzColors.onSurfaceVariant),
          ),
        ),
      );
    }

    final paymentsAsync = ref.watch(expeditorPaymentsSummaryProvider('list'));
    final payments = ((paymentsAsync.valueOrNull?['data'] as List?) ?? const [])
        .map((e) => Map<String, dynamic>.from(e as Map))
        .toList();
    final debtorsAsync = ref.watch(expeditorDebtorsProvider);
    final debtors = searchExpeditorDebtorRows(
      filterExpeditorDebtorRows(
        debtorsAsync.valueOrNull ?? const [],
        _filterKeys[_filter],
      ),
      _search,
    );

    return Scaffold(
      backgroundColor: TzColors.background,
      drawer: const ExpeditorDrawer(),
      appBar: _appBar(syncAt),
      body: RefreshIndicator(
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
            const ExpeditorReturnedPaymentsBanner(),
            ExpeditorCashSummary(payments: payments),
            const SizedBox(height: TzSpace.lg),
            TzSegmentTabs(
              labels: [
                '${expeditorLabel('Оплаты', 'To\'lovlar')} (${payments.length})',
                '${expeditorLabel('Должники', 'Qarzdorlar')} (${debtors.length})',
              ],
              selected: _tab,
              onSelect: (i) => setState(() => _tab = i),
            ),
            const SizedBox(height: TzSpace.md),
            if (_tab == 0)
              ..._paymentsPanel(paymentsAsync, payments)
            else
              ..._debtorsPanel(debtorsAsync, debtors),
          ],
        ),
      ),
    );
  }

  List<Widget> _paymentsPanel(
    AsyncValue<Map<String, dynamic>> async,
    List<Map<String, dynamic>> rows,
  ) {
    if (async.isLoading && !async.hasValue) return [_loader()];
    if (async.hasError && !async.hasValue) {
      return [
        _message(
          expeditorLabel('Ошибка: ${async.error}', 'Xatolik: ${async.error}'),
        ),
      ];
    }
    if (rows.isEmpty) {
      return [
        TzEmptyBlock(
          icon: Icons.account_balance_wallet_outlined,
          title: expeditorLabel('Пока здесь пусто', 'Hozircha bo\'sh'),
        ),
      ];
    }
    return [
      for (final p in rows) ...[
        ExpeditorPaymentRowCard(payment: p),
        const SizedBox(height: TzSpace.md),
      ],
    ];
  }

  List<Widget> _debtorsPanel(
    AsyncValue<List<Map<String, dynamic>>> async,
    List<Map<String, dynamic>> rows,
  ) {
    return [
      TextField(
        controller: _searchCtrl,
        style: TzText.bodyMd,
        decoration: tzInputDecoration(
          hint: expeditorLabel('Поиск…', 'Qidirish…'),
        ).copyWith(
          prefixIcon: const Icon(
            Icons.search,
            size: 18,
            color: TzColors.onSurfaceVariant,
          ),
        ),
        onChanged: (v) => setState(() => _search = v),
      ),
      const SizedBox(height: TzSpace.sm),
      Row(
        children: [
          for (var i = 0; i < _filterKeys.length; i++) ...[
            if (i > 0) const SizedBox(width: TzSpace.sm),
            ChoiceChip(
              label: Text(
                i == 0
                    ? expeditorLabel('Все', 'Hammasi')
                    : expeditorLabel('Просрочено', 'Muddati o\'tgan'),
              ),
              selected: _filter == i,
              showCheckmark: false,
              labelStyle: TzText.labelMd.copyWith(
                color: _filter == i ? TzColors.onPrimary : TzColors.onSurface,
              ),
              shape: const StadiumBorder(),
              onSelected: (_) => setState(() => _filter = i),
            ),
          ],
        ],
      ),
      const SizedBox(height: TzSpace.md),
      if (async.isLoading && !async.hasValue)
        _loader()
      else if (async.hasError && !async.hasValue)
        _message(
          expeditorLabel('Ошибка: ${async.error}', 'Xatolik: ${async.error}'),
        )
      else if (rows.isEmpty)
        TzEmptyBlock(
          icon: Icons.person_search_outlined,
          title: expeditorLabel('Пока здесь пусто', 'Hozircha bo\'sh'),
        )
      else
        for (final c in rows) ...[
          _debtorCard(c),
          const SizedBox(height: TzSpace.md),
        ],
    ];
  }

  Widget _debtorCard(Map<String, dynamic> c) {
    final clientId = c['id'] as int?;
    final bal = (c['balance'] as num?)?.toDouble() ?? 0;
    final opening = (c['opening_debt'] as num?)?.toDouble() ?? 0;
    final fromOps = bal.abs() - opening;
    return ExpeditorDebtorCard(
      name: c['name']?.toString() ?? '—',
      address: c['address']?.toString(),
      balance: bal,
      openingDebt: opening > 0.01 ? opening : null,
      enteredDebt: opening > 0.01 && fromOps > 0.01 ? fromOps : null,
      dueAt: c['overdue_at']?.toString(),
      onTap: clientId == null
          ? null
          : () => context.push(expeditorDebtorCardPath(clientId), extra: c),
    );
  }

  Widget _loader() => const Padding(
        padding: EdgeInsets.all(TzSpace.xl),
        child:
            Center(child: CircularProgressIndicator(color: TzColors.primary)),
      );

  Widget _message(String text) => Padding(
        padding: const EdgeInsets.all(TzSpace.xl),
        child: Text(
          text,
          textAlign: TextAlign.center,
          style: TzText.bodyMd.copyWith(color: TzColors.onSurfaceVariant),
        ),
      );
}
