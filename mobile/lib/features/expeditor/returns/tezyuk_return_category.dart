import 'package:flutter/material.dart';

import '../shared/tezyuk_expeditor_chrome.dart';
import 'tezyuk_return_item_card.dart';
import 'tezyuk_return_kind.dart';
import 'tezyuk_return_tokens.dart';

class TezyukReturnCategoryAccordion extends StatelessWidget {
  final String title;
  final List<Map<String, dynamic>> items;
  final bool open;
  final TezyukReturnKind kind;
  final Map<int, double> qty;
  final Map<int, double> cash;
  final Map<int, bool> sumMode;
  final Map<int, String> peresortName;
  final bool busy;
  final bool bonus;
  final VoidCallback onToggle;
  final void Function(int pid, double v) onQty;
  final void Function(int pid, double v) onCash;
  final void Function(int pid, bool sum) onMode;
  final void Function(int pid) onMagnet;
  final void Function(Map<String, dynamic> p) onPeresort;
  final void Function(int pid) onUndoPeresort;

  const TezyukReturnCategoryAccordion({
    super.key,
    required this.title,
    required this.items,
    required this.open,
    required this.kind,
    required this.qty,
    required this.cash,
    required this.sumMode,
    required this.peresortName,
    required this.busy,
    required this.onToggle,
    required this.onQty,
    required this.onCash,
    required this.onMode,
    required this.onMagnet,
    required this.onPeresort,
    required this.onUndoPeresort,
    this.bonus = false,
  });

  @override
  Widget build(BuildContext context) {
    var picked = 0;
    for (final p in items) {
      final id = p['product_id'] as int;
      if ((qty[id] ?? 0) > 0 || (cash[id] ?? 0) > 0) picked++;
    }
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      decoration: BoxDecoration(
        color: TezyukReturnTokens.surfaceLow,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: TezyukReturnTokens.outlineVariant),
      ),
      child: Column(
        children: [
          InkWell(
            onTap: onToggle,
            child: Container(
              padding: const EdgeInsets.all(10),
              color: open
                  ? TezyukReturnTokens.primaryContainer.withValues(alpha: 0.3)
                  : TezyukReturnTokens.surfaceLow,
              child: Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          title,
                          style: const TextStyle(fontWeight: FontWeight.w600),
                        ),
                        Text(
                          kind == TezyukReturnKind.toliq
                              ? expeditorLabel(
                                  '100% объёма заказа',
                                  '100% zakaz hajmi',
                                )
                              : expeditorLabel(
                                  'Товаров: ${items.length}',
                                  '${items.length} ta mahsulot',
                                ),
                          style: const TextStyle(
                            fontSize: 12,
                            color: TezyukReturnTokens.onSurfaceVariant,
                          ),
                        ),
                      ],
                    ),
                  ),
                  Container(
                    padding:
                        const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                    decoration: BoxDecoration(
                      color: kind == TezyukReturnKind.toliq || picked > 0
                          ? TezyukReturnTokens.successContainer
                          : TezyukReturnTokens.surfaceContainer,
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: Text(
                      kind == TezyukReturnKind.toliq
                          ? '100%'
                          : (picked > 0
                              ? expeditorLabel(
                                  'Выбрано: $picked',
                                  '$picked ta tanlangan',
                                )
                              : expeditorLabel('0 шт', '0 ta')),
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w600,
                        color: kind == TezyukReturnKind.toliq || picked > 0
                            ? TezyukReturnTokens.onSuccessContainer
                            : TezyukReturnTokens.onSurfaceVariant,
                      ),
                    ),
                  ),
                  Icon(open ? Icons.expand_less : Icons.expand_more),
                ],
              ),
            ),
          ),
          if (open)
            Padding(
              padding: const EdgeInsets.all(8),
              child: Column(
                children: [
                  for (final p in items)
                    TezyukReturnItemCard(
                      product: bonus
                          ? {
                              ...p,
                              'max_qty': p['max_qty'],
                              'price': p['price'],
                            }
                          : p,
                      qty: qty[p['product_id'] as int] ?? 0,
                      cash: cash[p['product_id'] as int] ?? 0,
                      sumMode: sumMode[p['product_id'] as int] == true,
                      peresortName: peresortName[p['product_id'] as int],
                      locked: kind == TezyukReturnKind.toliq,
                      bonus: bonus,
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
            ),
        ],
      ),
    );
  }
}
