import 'package:flutter/material.dart';

import '../shared/tezyuk_expeditor_chrome.dart';
import 'tezyuk_return_category.dart';
import 'tezyuk_return_form.pure.dart';
import 'tezyuk_return_kind.dart';
import 'tezyuk_return_tokens.dart';

class TezyukReturnProducts extends StatelessWidget {
  final TezyukReturnKind kind;
  final List<Map<String, dynamic>> products;
  final Map<int, double> qty;
  final Map<int, double> cash;
  final Map<int, bool> sumMode;
  final Map<int, String> peresortName;
  final int openCat;
  final bool busy;
  final ValueChanged<int> onOpenCat;
  final void Function(int pid, double v) onQty;
  final void Function(int pid, double v) onCash;
  final void Function(int pid, bool sum) onMode;
  final void Function(int pid) onMagnet;
  final void Function(Map<String, dynamic> p) onPeresort;
  final void Function(int pid) onUndoPeresort;

  const TezyukReturnProducts({
    super.key,
    required this.kind,
    required this.products,
    required this.qty,
    required this.cash,
    required this.sumMode,
    required this.peresortName,
    required this.openCat,
    required this.busy,
    required this.onOpenCat,
    required this.onQty,
    required this.onCash,
    required this.onMode,
    required this.onMagnet,
    required this.onPeresort,
    required this.onUndoPeresort,
  });

  @override
  Widget build(BuildContext context) {
    final groups = groupReturnItemsByCategory(
      products,
      emptyLabel: expeditorLabel('Без категории', 'Kategoriyasiz'),
    );
    var selected = 0;
    for (final p in products) {
      final id = p['product_id'] as int;
      if ((qty[id] ?? 0) > 0 || (cash[id] ?? 0) > 0) selected++;
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Expanded(
              child: Text(
                expeditorLabel(
                  'Товары (категории)',
                  'Mahsulotlar (Kategoriyalar)',
                ),
                style: const TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                  color: TezyukReturnTokens.onSurfaceVariant,
                ),
              ),
            ),
            Text(
              kind == TezyukReturnKind.toliq
                  ? expeditorLabel('100% полностью', '100% to\'liq')
                  : expeditorLabel(
                      'Выбрано: $selected',
                      '$selected ta tanlangan',
                    ),
              style: const TextStyle(
                color: TezyukReturnTokens.primary,
                fontWeight: FontWeight.w700,
                fontSize: 12,
              ),
            ),
          ],
        ),
        const SizedBox(height: 8),
        for (var i = 0; i < groups.length; i++)
          TezyukReturnCategoryAccordion(
            title: groups[i].name,
            items: groups[i].items,
            open: openCat == i,
            kind: kind,
            qty: qty,
            cash: cash,
            sumMode: sumMode,
            peresortName: peresortName,
            busy: busy,
            onToggle: () => onOpenCat(openCat == i ? -1 : i),
            onQty: onQty,
            onCash: onCash,
            onMode: onMode,
            onMagnet: onMagnet,
            onPeresort: onPeresort,
            onUndoPeresort: onUndoPeresort,
          ),
      ],
    );
  }
}
