import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../agent/orders/order_create_models.dart' show formatMoneySpaced;
import '../expeditor_providers.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';
import 'expeditor_returned_payments_page.dart';
import 'tezyuk_pay_chrome.dart';

/// Kassir tomonidan ekspeditorga «qaytarilgan» (xato) to'lovlar banneri.
/// Bosilganda «To'lovni o'zgartirish» sahifasi ochiladi (taymerli ro'yxat).
class ExpeditorReturnedPaymentsBanner extends ConsumerStatefulWidget {
  const ExpeditorReturnedPaymentsBanner({super.key});

  @override
  ConsumerState<ExpeditorReturnedPaymentsBanner> createState() =>
      _ExpeditorReturnedPaymentsBannerState();
}

class _ExpeditorReturnedPaymentsBannerState
    extends ConsumerState<ExpeditorReturnedPaymentsBanner> {
  Timer? _ticker;

  @override
  void initState() {
    super.initState();
    _ticker = Timer.periodic(const Duration(seconds: 1), (_) {
      if (mounted) setState(() {});
    });
  }

  @override
  void dispose() {
    _ticker?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final items = ref.watch(expeditorReturnedPaymentsProvider).maybeWhen(
          data: (list) => list,
          orElse: () => const <Map<String, dynamic>>[],
        );
    if (items.isEmpty) return const SizedBox.shrink();

    final visible = activeReturnedPayments(items, DateTime.now());
    if (visible.isEmpty) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) ref.invalidate(expeditorReturnedPaymentsProvider);
      });
      return const SizedBox.shrink();
    }

    final first = visible.first;
    final client = first['client_name']?.toString() ?? '—';
    final amount = (first['amount'] as num?)?.toDouble() ?? 0;
    final reason = first['reason']?.toString().trim();
    final more = visible.length - 1;
    final detail = StringBuffer('$client — ${formatMoneySpaced(amount)} '
        '${tzSomUnit()}');
    if (reason != null && reason.isNotEmpty) detail.write(' ($reason)');
    detail.write('. ');
    if (more > 0) {
      detail.write(expeditorLabel('Ещё $more. ', 'Yana $more ta. '));
    }
    detail.write(expeditorLabel('Отправьте снова.', 'Qayta yuboring.'));

    return Padding(
      padding: const EdgeInsets.only(bottom: TzSpace.lg),
      child: Material(
        color: TzColors.errorContainer,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(TzRadius.lg),
          side: const BorderSide(color: TzColors.outlineVariant),
        ),
        child: InkWell(
          borderRadius: BorderRadius.circular(TzRadius.lg),
          onTap: () => Navigator.of(context).push(
            MaterialPageRoute<void>(
              builder: (_) => const ExpeditorReturnedPaymentsPage(),
            ),
          ),
          child: Padding(
            padding: const EdgeInsets.all(TzSpace.md),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Icon(
                  Icons.error_outline,
                  size: 22,
                  color: TzColors.error,
                ),
                const SizedBox(width: TzSpace.md),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        expeditorLabel(
                          'Возвращено оплат: ${visible.length}',
                          '${visible.length} ta to\'lov qaytarildi',
                        ),
                        style: TzText.labelLg
                            .copyWith(color: TzColors.onErrorContainer),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        detail.toString(),
                        style: TzText.bodySm
                            .copyWith(color: TzColors.onErrorContainer),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

List<Map<String, dynamic>> activeReturnedPayments(
  List<Map<String, dynamic>> items,
  DateTime now,
) =>
    items.where((m) {
      final exp =
          DateTime.tryParse(m['expires_at']?.toString() ?? '')?.toLocal();
      return exp != null && exp.isAfter(now);
    }).toList();
