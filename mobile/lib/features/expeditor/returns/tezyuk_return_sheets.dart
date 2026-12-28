import 'package:flutter/material.dart';

import '../shared/tezyuk_expeditor_chrome.dart';
import 'tezyuk_return_tokens.dart';

Future<Map<String, dynamic>?> showTezyukPeresortSheet({
  required BuildContext context,
  required String originName,
  required List<Map<String, dynamic>> options,
  required int? selectedId,
}) {
  return showModalBottomSheet<Map<String, dynamic>>(
    context: context,
    isScrollControlled: true,
    backgroundColor: TezyukReturnTokens.surfaceLowest,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
    ),
    builder: (ctx) => _PeresortSheet(
      originName: originName,
      options: options,
      selectedId: selectedId,
    ),
  );
}

class _PeresortSheet extends StatefulWidget {
  final String originName;
  final List<Map<String, dynamic>> options;
  final int? selectedId;
  const _PeresortSheet({
    required this.originName,
    required this.options,
    required this.selectedId,
  });

  @override
  State<_PeresortSheet> createState() => _PeresortSheetState();
}

class _PeresortSheetState extends State<_PeresortSheet> {
  String _q = '';

  @override
  Widget build(BuildContext context) {
    final q = _q.trim().toLowerCase();
    final shown = widget.options.where((o) {
      final name = (o['name']?.toString() ?? '').toLowerCase();
      return q.isEmpty || name.contains(q);
    }).toList();
    return Padding(
      padding: EdgeInsets.fromLTRB(
        16,
        16,
        16,
        16 + MediaQuery.of(context).viewInsets.bottom,
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      expeditorLabel(
                        'Выбор товара для пересорта',
                        'Peresort mahsulot tanlash',
                      ),
                      style: const TextStyle(
                        fontWeight: FontWeight.w700,
                        fontSize: 16,
                      ),
                    ),
                    Text(
                      '${expeditorLabel('Исходный товар', 'Asl mahsulot')}: ${widget.originName}',
                      style: const TextStyle(
                        fontSize: 12,
                        color: TezyukReturnTokens.onSurfaceVariant,
                      ),
                    ),
                  ],
                ),
              ),
              IconButton(
                onPressed: () => Navigator.pop(context),
                icon: const Icon(Icons.close),
              ),
            ],
          ),
          TextField(
            onChanged: (v) => setState(() => _q = v),
            decoration: InputDecoration(
              prefixIcon: const Icon(Icons.search),
              hintText: expeditorLabel(
                'Поиск товара для замены...',
                'Almashtiriladigan mahsulotni qidirish...',
              ),
            ),
          ),
          const SizedBox(height: 8),
          if (shown.isEmpty)
            Padding(
              padding: const EdgeInsets.all(12),
              child: Text(
                expeditorLabel('Товар не найден', 'Mahsulot topilmadi'),
                textAlign: TextAlign.center,
              ),
            )
          else
            for (final o in shown)
              Padding(
                padding: const EdgeInsets.only(bottom: 6),
                child: Material(
                  color: (o['id'] as num?)?.toInt() == widget.selectedId
                      ? TezyukReturnTokens.primary.withValues(alpha: 0.12)
                      : TezyukReturnTokens.surfaceLow,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12),
                    side: BorderSide(
                      color: (o['id'] as num?)?.toInt() == widget.selectedId
                          ? TezyukReturnTokens.primary
                          : TezyukReturnTokens.outlineVariant,
                    ),
                  ),
                  child: InkWell(
                    onTap: () => Navigator.pop(context, o),
                    borderRadius: BorderRadius.circular(12),
                    child: Padding(
                      padding: const EdgeInsets.all(10),
                      child: Row(
                        children: [
                          Expanded(
                            child: Text(
                              '${o['name'] ?? ''}',
                              style: const TextStyle(fontWeight: FontWeight.w600),
                            ),
                          ),
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 8,
                              vertical: 2,
                            ),
                            decoration: BoxDecoration(
                              color: TezyukReturnTokens.successContainer,
                              borderRadius: BorderRadius.circular(999),
                            ),
                            child: Text(
                              expeditorLabel('Выбрать', 'Tanlash'),
                              style: const TextStyle(
                                fontSize: 11,
                                fontWeight: FontWeight.w600,
                                color: TezyukReturnTokens.onSuccessContainer,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
          if (widget.selectedId != null)
            TextButton(
              onPressed: () => Navigator.pop(context, {'id': 0, 'name': ''}),
              child: Text(
                expeditorLabel(
                  'Вернуть исходный товар',
                  'Asl mahsulotga qaytarish',
                ),
                style: const TextStyle(color: TezyukReturnTokens.error),
              ),
            ),
        ],
      ),
    );
  }
}

Future<void> showTezyukBonusSumNotice(BuildContext context, {required bool full}) {
  return showDialog<void>(
    context: context,
    builder: (ctx) => Dialog(
      backgroundColor: TezyukReturnTokens.surfaceLowest,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  width: 36,
                  height: 36,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: TezyukReturnTokens.primaryContainer,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: const Icon(
                    Icons.info,
                    size: 20,
                    color: TezyukReturnTokens.onPrimaryContainer,
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        full
                            ? expeditorLabel(
                                'Режим суммы при полном возврате',
                                'To\'liq vozvratda summa rejimi',
                              )
                            : expeditorLabel(
                                'Ввод бонуса суммой',
                                'Bonusni summada kiritish',
                              ),
                        style: const TextStyle(
                          fontWeight: FontWeight.w700,
                          fontSize: 16,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        full
                            ? expeditorLabel(
                                'При полном возврате стоимость товара и бонуса не уменьшается ниже 100%. Можно распределить между шт и суммой или сделать пересорт.',
                                'To\'liq vozvratda mahsulot va bonus qiymati maksimal 100% dan kamaytirilmaydi. Dona va summa o\'rtasida taqsimlash yoki peresort qilish mumkin.',
                              )
                            : expeditorLabel(
                                'Значение в шт хранится отдельно. Сумма шт и суммы не должна превышать максимальный бонусный баланс товара. Если меньше — разница с предупреждением переходит в долг клиента.',
                                'Donadagi qiymat alohida saqlanadi. Dona va summa yig\'indisi mahsulotning maksimal bonus balansidan oshmasligi kerak. Agar kam bo\'lsa, farq ogohlantirish bilan mijoz qarzdorligiga o\'tkaziladi.',
                              ),
                        style: const TextStyle(
                          fontSize: 12,
                          color: TezyukReturnTokens.onSurfaceVariant,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            FilledButton(
              onPressed: () => Navigator.pop(ctx),
              style: FilledButton.styleFrom(
                backgroundColor: TezyukReturnTokens.primary,
                minimumSize: const Size.fromHeight(40),
              ),
              child: Text(expeditorLabel('Понятно', 'Tushunarli')),
            ),
          ],
        ),
      ),
    ),
  );
}
