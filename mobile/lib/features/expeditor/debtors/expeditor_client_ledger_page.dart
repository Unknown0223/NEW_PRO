import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../expeditor_providers.dart';
import '../payments/tezyuk_pay_chrome.dart';
import '../shared/expeditor_history_filter.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';
import 'expeditor_debtor_panels.dart';

/// «Akt sverki» — mijoz ledger jadvali + sana filtri.
class ExpeditorClientLedgerPage extends ConsumerStatefulWidget {
  final int clientId;
  const ExpeditorClientLedgerPage({super.key, required this.clientId});

  @override
  ConsumerState<ExpeditorClientLedgerPage> createState() =>
      _ExpeditorClientLedgerPageState();
}

class _ExpeditorClientLedgerPageState
    extends ConsumerState<ExpeditorClientLedgerPage> {
  HistoryDateRange _range = debtorDefaultRange();
  bool _touched = false;

  @override
  Widget build(BuildContext context) {
    final q =
        (clientId: widget.clientId, from: _range.fromIso, to: _range.toIso);
    return Scaffold(
      backgroundColor: TzColors.background,
      appBar: tzPayAppBar(
        leading: const TzBackSquare(),
        title: expeditorLabel('Акт сверки', 'Akt sverki'),
      ),
      body: RefreshIndicator(
        color: TzColors.primary,
        onRefresh: () async => ref.invalidate(expeditorClientLedgerProvider(q)),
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
                        _range = debtorDefaultRange();
                        _touched = false;
                      })
                  : null,
            ),
            const SizedBox(height: TzSpace.lg),
            DebtorLedgerPanel(clientId: widget.clientId, range: _range),
          ],
        ),
      ),
    );
  }
}
