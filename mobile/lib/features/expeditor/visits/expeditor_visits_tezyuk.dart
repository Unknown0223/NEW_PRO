import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/ui/agent_ui.dart';
import '../../../core/ui/agent_ui_extended.dart';
import '../../../core/utils/client_navigation.dart';
import '../../../core/utils/external_actions.dart';
import '../expeditor_providers.dart';
import '../shared/balance_by_agent_sheet.dart';
import '../shared/expeditor_list_search.pure.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';
import '../shell/expeditor_drawer.dart';
import 'expeditor_visits_tezyuk_filter.dart';
import 'tezyuk_visit_card.dart';
import 'tezyuk_visit_filter_grid.dart';
import 'tezyuk_visits_header.dart';

/// Stitch `tashriflar_va_xarita` — faqat TezYuk.
class ExpeditorVisitsTezyukView extends ConsumerStatefulWidget {
  const ExpeditorVisitsTezyukView({super.key});

  @override
  ConsumerState<ExpeditorVisitsTezyukView> createState() =>
      _ExpeditorVisitsTezyukViewState();
}

class _ExpeditorVisitsTezyukViewState
    extends ConsumerState<ExpeditorVisitsTezyukView> {
  int _chip = 0;
  String _search = '';
  final _searchCtrl = TextEditingController();

  static const _chipIcons = [
    (Icons.apps, TzColors.onSurface),
    (Icons.schedule, TzColors.warning),
    (Icons.check_circle_outline, TzColors.success),
    (Icons.account_balance_wallet_outlined, TzColors.error),
    (Icons.assignment_return_outlined, TzColors.secondary),
  ];

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  Future<void> _refresh() async {
    ref.invalidate(expeditorVisitsProvider('active'));
    ref.invalidate(expeditorVisitsProvider('completed'));
    await Future.wait([
      ref.read(expeditorVisitsProvider('active').future),
      ref.read(expeditorVisitsProvider('completed').future),
    ]);
  }

  @override
  Widget build(BuildContext context) {
    final active = ref.watch(expeditorVisitsProvider('active'));
    final completed = ref.watch(expeditorVisitsProvider('completed'));
    final filterKey = tezyukVisitChipKeys[_chip];
    final merged = mergeTezyukVisitRows(
      active.valueOrNull ?? const [],
      completed.valueOrNull ?? const [],
    );
    final rows = searchExpeditorVisitRows(
      filterTezyukVisitRows(merged, filterKey),
      _search,
    );
    final counts = countTezyukVisitChips(merged);
    final labels = tezyukVisitChipLabels;

    return Scaffold(
      backgroundColor: TzColors.background,
      drawer: const ExpeditorDrawer(),
      appBar: const TzVisitsHeader(),
      body: RefreshIndicator(
        color: TzColors.primary,
        onRefresh: _refresh,
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.fromLTRB(
            TzSpace.page,
            TzSpace.lg,
            TzSpace.page,
            100,
          ),
          children: [
            _searchRow(rows),
            const SizedBox(height: TzSpace.md),
            TzVisitFilterGrid(
              selectedIndex: _chip,
              onSelected: (i) => setState(() => _chip = i),
              options: [
                for (var i = 0; i < labels.length; i++)
                  TzVisitFilterOption(
                    label: labels[i],
                    icon: _chipIcons[i].$1,
                    iconColor: _chipIcons[i].$2,
                    count: counts[i],
                  ),
              ],
            ),
            const SizedBox(height: TzSpace.md),
            ..._listSection(active, completed, rows),
          ],
        ),
      ),
    );
  }

  Widget _searchRow(List<Map<String, dynamic>> rows) {
    return Row(
      children: [
        Expanded(
          child: SizedBox(
            height: 44,
            child: TextField(
              controller: _searchCtrl,
              onChanged: (v) => setState(() => _search = v),
              style: TzText.bodyMd,
              textAlignVertical: TextAlignVertical.center,
              decoration: InputDecoration(
                isDense: true,
                contentPadding: const EdgeInsets.symmetric(horizontal: 12),
                hintText: expeditorLabel(
                  'Название магазина или адрес...',
                  'Do\'kon nomi yoki manzil...',
                ),
                hintStyle: TzText.bodyMd.copyWith(color: TzColors.outline),
                prefixIcon: const Icon(
                  Icons.search,
                  size: 20,
                  color: TzColors.onSurfaceVariant,
                ),
                prefixIconConstraints:
                    const BoxConstraints(minWidth: 40, minHeight: 44),
              ),
            ),
          ),
        ),
        const SizedBox(width: TzSpace.sm),
        Material(
          color: TzColors.surfaceLowest,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(TzRadius.md),
            side: const BorderSide(color: TzColors.outlineVariant),
          ),
          child: InkWell(
            onTap: () => _openMap(rows),
            borderRadius: BorderRadius.circular(TzRadius.md),
            child: SizedBox(
              height: 44,
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 12),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(Icons.map_outlined, size: 20, color: TzColors.primary),
                    const SizedBox(width: 6),
                    Text(
                      expeditorLabel('Карта', 'Xarita'),
                      style: TzText.labelMd.copyWith(color: TzColors.primary),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }

  List<Widget> _listSection(
    AsyncValue<List<Map<String, dynamic>>> active,
    AsyncValue<List<Map<String, dynamic>>> completed,
    List<Map<String, dynamic>> rows,
  ) {
    if (active.isLoading || completed.isLoading) {
      return const [
        SizedBox(height: 120),
        Center(child: CircularProgressIndicator(color: TzColors.primary)),
      ];
    }
    final err = active.error ?? completed.error;
    if (err != null) {
      return [
        const SizedBox(height: 48),
        Center(
          child: Text(
            expeditorLabel('Ошибка: $err', 'Xatolik: $err'),
            style: TzText.bodyMd.copyWith(color: TzColors.onSurfaceVariant),
          ),
        ),
      ];
    }
    if (rows.isEmpty) {
      return [
        SizedBox(
          height: MediaQuery.sizeOf(context).height * 0.4,
          child: AgentEmptyState.fill(
            message: expeditorLabel('Пока здесь пусто', 'Hozircha bo\'sh'),
          ),
        ),
      ];
    }
    final nextIndex = rows.indexWhere((r) => !tezyukVisitIsDone(r));
    return [
      for (var i = 0; i < rows.length; i++) ...[
        if (i > 0) const SizedBox(height: TzSpace.md),
        _card(rows[i], isNext: i == nextIndex),
      ],
    ];
  }

  Widget _card(Map<String, dynamic> r, {required bool isNext}) {
    final isDone = tezyukVisitIsDone(r);
    final lat = (r['latitude'] as num?)?.toDouble();
    final lng = (r['longitude'] as num?)?.toDouble();
    final hasCoords =
        lat != null && lng != null && hasValidLatLng(lat, lng);
    final phone = r['phone']?.toString();
    return TzVisitCard(
      row: r,
      isNext: isNext,
      onOpen: () => _openVisit(r, readOnly: isDone),
      onBalanceTap: () => _showBalanceSheet(r),
      onNavigate: hasCoords ? () => _navigate(lat, lng) : null,
      onCall: hasDialablePhone(phone) ? () => _call(phone!) : null,
    );
  }

  Future<void> _navigate(double lat, double lng) async {
    final ok = await openDirectionsToClient(latitude: lat, longitude: lng);
    if (!ok && mounted) {
      showAgentToast(
        context,
        expeditorLabel('Не удалось открыть навигацию', 'Navigatsiyani ochib bo\'lmadi'),
      );
    }
  }

  Future<void> _call(String phone) async {
    final ok = await launchPhoneCall(phone);
    if (!ok && mounted) {
      showAgentToast(
        context,
        expeditorLabel('Не удалось позвонить', 'Qo\'ng\'iroq qilib bo\'lmadi'),
      );
    }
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
    context.push(
      '/exp-visits-map',
      extra: withCoords,
    );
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
