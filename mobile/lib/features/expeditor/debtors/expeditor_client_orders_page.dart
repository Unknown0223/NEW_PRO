import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../expeditor_providers.dart';
import '../payments/tezyuk_pay_chrome.dart';
import '../shared/expeditor_history_filter.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';
import 'expeditor_debtor_panels.dart';

/// «Buyurtmalar tarixi» — mijoz zakazlari + sana filtri.
class ExpeditorClientOrdersPage extends ConsumerStatefulWidget {
  final int clientId;
  const ExpeditorClientOrdersPage({super.key, required this.clientId});

  @override
  ConsumerState<ExpeditorClientOrdersPage> createState() =>
      _ExpeditorClientOrdersPageState();
}

class _ExpeditorClientOrdersPageState
    extends ConsumerState<ExpeditorClientOrdersPage> {
  static HistoryDateRange _initial() => HistoryPreset.thisWeek.resolve();

  HistoryDateRange _range = _initial();
  bool _touched = false;

  @override
  Widget build(BuildContext context) {
    final q =
        (clientId: widget.clientId, from: _range.fromIso, to: _range.toIso);
    return Scaffold(
      backgroundColor: TzColors.background,
      appBar: tzPayAppBar(
        leading: const TzBackSquare(),
        title: expeditorLabel('История заказов', 'Buyurtmalar tarixi'),
      ),
      body: RefreshIndicator(
        color: TzColors.primary,
        onRefresh: () async => ref.invalidate(expeditorClientOrdersProvider(q)),
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.fromLTRB(
            TzSpace.page,
            TzSpace.lg,
            TzSpace.page,
            TzSpace.xl,
          ),
          children: [
            DebtorDateFilterCard(
              range: _range,
              onChanged: (r) => setState(() {
                _range = r;
                _touched = true;
              }),
              onReset: _touched
                  ? () => setState(() {
                        _range = _initial();
                        _touched = false;
                      })
                  : null,
            ),
            const SizedBox(height: TzSpace.lg),
            DebtorOrdersPanel(clientId: widget.clientId, range: _range),
          ],
        ),
      ),
    );
  }
}
