import 'package:flutter/material.dart';

import '../../agent/orders/order_create_models.dart' show formatMoneySpaced;
import '../shared/tezyuk_expeditor_chrome.dart';
import 'tezyuk_return_form.pure.dart';
import 'tezyuk_return_kind.dart';
import 'tezyuk_return_item_card.dart';
import 'tezyuk_return_tokens.dart';

class TezyukReturnBonusSection extends StatelessWidget {
  final TezyukReturnKind kind;
  final List<Map<String, dynamic>> items;
  final Map<int, double> qty;
  final Map<int, double> cash;
  final Map<int, bool> sumMode;
  final Map<int, String> peresortName;
  final bool busy;
  final void Function(int pid, double v) onQty;
  final void Function(int pid, double v) onCash;
  final void Function(int pid, bool sum) onMode;
  final void Function(int pid) onMagnet;
  final void Function(Map<String, dynamic> p) onPeresort;
  final void Function(int pid) onUndoPeresort;

  const TezyukReturnBonusSection({
    super.key,
    required this.kind,
    required this.items,
    required this.qty,
    required this.cash,
    required this.sumMode,
    required this.peresortName,
    required this.busy,
    required this.onQty,
    required this.onCash,
    required this.onMode,
    required this.onMagnet,
    required this.onPeresort,
    required this.onUndoPeresort,
  });

  @override
  Widget build(BuildContext context) {
    if (items.isEmpty) return const SizedBox.shrink();
    var dona = 0.0;
    var sum = 0.0;
    for (final p in items) {
      final id = p['product_id'] as int;
      dona += qty[id] ?? 0;
      sum += cash[id] ?? 0;
    }
    final parts = <String>[
      if (dona > 0) '${returnQtyText(dona)} ${expeditorLabel('шт', 'dona')}',
      if (sum > 0)
        '+${formatMoneySpaced(sum)} ${expeditorLabel('сум', 'so\'m')}',
    ];
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: TezyukReturnTokens.primaryContainer,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: TezyukReturnTokens.primary),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Container(
                width: 32,
                height: 32,
                decoration: BoxDecoration(
                  color: TezyukReturnTokens.primary,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: const Icon(Icons.redeem, color: Colors.white, size: 18),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      kind == TezyukReturnKind.toliq
                          ? expeditorLabel(
                              'Расчёт бонуса (полный)',
                              'Bonus hisobi (To\'liq)',
                            )
                          : expeditorLabel('Расчёт бонуса', 'Bonus hisobi'),
                      style: const TextStyle(
                        fontWeight: FontWeight.w600,
                        color: TezyukReturnTokens.onPrimaryContainer,
                      ),
                    ),
                    Text(
                      kind == TezyukReturnKind.toliq
                          ? expeditorLabel(
                              'Шт / Сумма + Пересорт (100%)',
                              'Dona / Summa + Peresort (100%)',
                            )
                          : expeditorLabel(
                              'Шт, сумма или оба + Пересорт',
                              'Dona, summa yoki ikkalasi + Peresort',
                            ),
                      style: const TextStyle(
                        fontSize: 12,
                        color: TezyukReturnTokens.onPrimaryContainer,
                      ),
                    ),
                  ],
                ),
              ),
              Text(
                parts.isEmpty
                    ? '0 ${expeditorLabel('шт', 'dona')}'
                    : parts.join(' • '),
                style: const TextStyle(
                  fontWeight: FontWeight.w700,
                  color: TezyukReturnTokens.onPrimaryContainer,
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          for (final p in items)
            TezyukReturnItemCard(
              product: {
                ...p,
                'max_qty': p['max_qty'],
                'price': p['price'],
              },
              qty: qty[p['product_id'] as int] ?? 0,
              cash: cash[p['product_id'] as int] ?? 0,
              sumMode: sumMode[p['product_id'] as int] == true,
              peresortName: peresortName[p['product_id'] as int],
              locked: kind == TezyukReturnKind.toliq,
              bonus: true,
              busy: busy,
              onQty: (v) => onQty(p['product_id'] as int, v),
              onCash: (v) => onCash(p['product_id'] as int, v),
              onMode: (s) => onMode(p['product_id'] as int, s),
              onMagnet: () => onMagnet(p['product_id'] as int),
              onPeresort: () => onPeresort(p),
              onUndo: () => onUndoPeresort(p['product_id'] as int),
            ),
        ],
      ),
    );
  }
}
