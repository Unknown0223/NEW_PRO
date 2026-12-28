import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../expeditor_providers.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';
import 'expeditor_payment_list_widgets.dart';
import 'expeditor_returned_payments_banner.dart';
import 'tezyuk_pay_chrome.dart';

class ExpeditorPaymentsInfoPage extends ConsumerStatefulWidget {
  const ExpeditorPaymentsInfoPage({super.key});

  @override
  ConsumerState<ExpeditorPaymentsInfoPage> createState() =>
      _ExpeditorPaymentsInfoPageState();
}

class _ExpeditorPaymentsInfoPageState
    extends ConsumerState<ExpeditorPaymentsInfoPage> {
  int _tab = 0;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) ref.invalidate(expeditorReturnedPaymentsProvider);
    });
  }

  @override
  Widget build(BuildContext context) {
    final groupBy = _tab == 0 ? 'list' : 'clients';
    final data = ref.watch(expeditorPaymentsSummaryProvider(groupBy));

    return Scaffold(
      backgroundColor: TzColors.background,
      appBar: tzPayAppBar(
        leading: const TzBackSquare(),
        title: expeditorLabel('Оплаты', 'To\'lovlar'),
      ),
      body: RefreshIndicator(
        color: TzColors.primary,
        onRefresh: () async {
          ref.invalidate(expeditorPaymentsSummaryProvider(groupBy));
          ref.invalidate(expeditorReturnedPaymentsProvider);
          await Future.wait([
            ref.read(expeditorPaymentsSummaryProvider(groupBy).future),
            ref.read(expeditorReturnedPaymentsProvider.future),
          ]);
        },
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
            TzSegmentTabs(
              labels: [
                expeditorLabel('Список оплат', 'To\'lovlar ro\'yxati'),
                expeditorLabel('По клиентам', 'Mijozlar bo\'yicha'),
              ],
              selected: _tab,
              onSelect: (i) => setState(() => _tab = i),
            ),
            const SizedBox(height: TzSpace.md),
            ...data.when(
              loading: () => const [
                Padding(
                  padding: EdgeInsets.all(TzSpace.xl),
                  child: Center(
                    child: CircularProgressIndicator(color: TzColors.primary),
                  ),
                ),
              ],
              error: (e, _) => [
                Padding(
                  padding: const EdgeInsets.all(TzSpace.xl),
                  child: Text(
                    expeditorLabel('Ошибка: $e', 'Xatolik: $e'),
                    textAlign: TextAlign.center,
                    style: TzText.bodyMd
                        .copyWith(color: TzColors.onSurfaceVariant),
                  ),
                ),
              ],
              data: (payload) {
                final rows = ((payload['data'] as List?) ?? const [])
                    .map((e) => Map<String, dynamic>.from(e as Map))
                    .toList();
                if (rows.isEmpty) {
                  return [
                    TzEmptyBlock(
                      icon: Icons.account_balance_wallet_outlined,
                      title:
                          expeditorLabel('Пока здесь пусто', 'Hozircha bo\'sh'),
                    ),
                  ];
                }
                return [
                  for (final r in rows) ...[
                    if (groupBy == 'list')
                      ExpeditorPaymentRowCard(payment: r)
                    else
                      ExpeditorPaymentClientCard(group: r),
                    const SizedBox(height: TzSpace.md),
                  ],
                ];
              },
            ),
          ],
        ),
      ),
    );
  }
}
