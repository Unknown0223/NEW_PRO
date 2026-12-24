import 'package:flutter/material.dart';

import '../../agent/orders/order_create_models.dart' show formatMoneySpaced;
import '../shared/tezyuk_expeditor_chrome.dart';
import 'tezyuk_return_form.pure.dart';
import 'tezyuk_return_kind.dart';
import 'tezyuk_return_tokens.dart';

Future<bool> showTezyukReturnConfirm({
  required BuildContext context,
  required TezyukReturnKind kind,
  required String clientName,
  required String orderNo,
  required List<Map<String, dynamic>> saleRows,
  required List<Map<String, dynamic>> bonusRows,
  required double saleSum,
  required int skidkaPct,
  required double skidka,
  required double bonusCash,
  required double debt,
  required double grand,
  void Function(int productId, bool sale)? onUndoPeresort,
}) async {
  final ok = await showDialog<bool>(
    context: context,
    builder: (ctx) => _ConfirmDialog(
      kind: kind,
      clientName: clientName,
      orderNo: orderNo,
      saleRows: saleRows,
      bonusRows: bonusRows,
      saleSum: saleSum,
      skidkaPct: skidkaPct,
      skidka: skidka,
      bonusCash: bonusCash,
      debt: debt,
      grand: grand,
      onUndoPeresort: onUndoPeresort,
    ),
  );
  return ok == true;
}

class _ConfirmDialog extends StatefulWidget {
  final TezyukReturnKind kind;
  final String clientName;
  final String orderNo;
  final List<Map<String, dynamic>> saleRows;
  final List<Map<String, dynamic>> bonusRows;
  final double saleSum;
  final int skidkaPct;
  final double skidka;
  final double bonusCash;
  final double debt;
  final double grand;
  final void Function(int productId, bool sale)? onUndoPeresort;

  const _ConfirmDialog({
    required this.kind,
    required this.clientName,
    required this.orderNo,
    required this.saleRows,
    required this.bonusRows,
    required this.saleSum,
    required this.skidkaPct,
    required this.skidka,
    required this.bonusCash,
    required this.debt,
    required this.grand,
    this.onUndoPeresort,
  });

  @override
  State<_ConfirmDialog> createState() => _ConfirmDialogState();
}

class _ConfirmDialogState extends State<_ConfirmDialog> {
  late final List<Map<String, dynamic>> _sale;
  late final List<Map<String, dynamic>> _bonus;

  @override
  void initState() {
    super.initState();
    _sale = [for (final r in widget.saleRows) Map<String, dynamic>.from(r)];
    _bonus = [for (final r in widget.bonusRows) Map<String, dynamic>.from(r)];
  }

  void _undo(Map<String, dynamic> row, bool sale) {
    final id = (row['product_id'] as num?)?.toInt() ?? 0;
    setState(() => row['peresort'] = null);
    widget.onUndoPeresort?.call(id, sale);
  }

  @override
  Widget build(BuildContext context) {
    final kind = widget.kind;
    return Dialog(
      backgroundColor: TezyukReturnTokens.surfaceLowest,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: SingleChildScrollView(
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
                            'Проверьте перед подтверждением',
                            'Tasdiqlashdan oldin tekshiring',
                          ),
                          style: const TextStyle(
                            fontWeight: FontWeight.w700,
                            fontSize: 16,
                          ),
                        ),
                        Text(
                          '${widget.clientName} • #${widget.orderNo}',
                          style: const TextStyle(
                            fontSize: 12,
                            color: TezyukReturnTokens.onSurfaceVariant,
                          ),
                        ),
                      ],
                    ),
                  ),
                  InkWell(
                    onTap: () => Navigator.pop(context, false),
                    borderRadius: BorderRadius.circular(12),
                    child: Container(
                      width: 32,
                      height: 32,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        color: TezyukReturnTokens.surfaceLow,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(
                          color: TezyukReturnTokens.outlineVariant,
                        ),
                      ),
                      child: const Icon(Icons.close, size: 18),
                    ),
                  ),
                ],
              ),
              _Box(
                title: kind == TezyukReturnKind.toliq
                    ? expeditorLabel(
                        'Товары продажи (100%)',
                        'Savdo mahsulotlari (100%)',
                      )
                    : expeditorLabel('Товары продажи', 'Savdo mahsulotlari'),
                rows: _sale,
                empty: expeditorLabel(
                  'Товар продажи не выбран',
                  'Savdo mahsuloti tanlanmagan',
                ),
                onUndo: (r) => _undo(r, true),
              ),
              if (_bonus.isNotEmpty)
                _Box(
                  title: kind == TezyukReturnKind.toliq
                      ? expeditorLabel(
                          'Бонусные товары (100%)',
                          'Bonus mahsulotlari (100%)',
                        )
                      : expeditorLabel('Бонусные товары', 'Bonus mahsulotlari'),
                  rows: _bonus,
                  tint: true,
                  onUndo: (r) => _undo(r, false),
                ),
              Container(
                margin: const EdgeInsets.only(top: 8),
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: TezyukReturnTokens.surfaceLow,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: TezyukReturnTokens.outlineVariant),
                ),
                child: Column(
                  children: [
                    _kv(
                      expeditorLabel('Сумма продажи', 'Savdo summasi'),
                      '${formatMoneySpaced(widget.saleSum)} ${_som()}',
                    ),
                    _kv(
                      widget.skidkaPct > 0
                          ? expeditorLabel(
                              'Скидка (${widget.skidkaPct}%)',
                              'Skidka (${widget.skidkaPct}%)',
                            )
                          : expeditorLabel('Скидка', 'Skidka'),
                      '-${formatMoneySpaced(widget.skidka)} ${_som()}',
                      color: TezyukReturnTokens.error,
                    ),
                    if (_bonus.isNotEmpty)
                      _kv(
                        expeditorLabel('Бонус (сумма)', 'Bonus (summa)'),
                        '${formatMoneySpaced(widget.bonusCash)} ${_som()}',
                        color: TezyukReturnTokens.primary,
                      ),
                    if (widget.debt > 0)
                      _kv(
                        expeditorLabel(
                          'Недостача бонуса (в долг)',
                          'Bonus kamomadi (Qarzga)',
                        ),
                        '${formatMoneySpaced(widget.debt)} ${_som()}',
                        color: TezyukReturnTokens.error,
                      ),
                    const Divider(),
                    _kv(
                      expeditorLabel('Итого возврат', 'Jami qaytarish'),
                      '${formatMoneySpaced(widget.grand)} ${_som()}',
                      color: TezyukReturnTokens.primary,
                      bold: true,
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton(
                      onPressed: () => Navigator.pop(context, false),
                      child: Text(expeditorLabel('Изменить', 'Tahrirlash')),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: FilledButton.icon(
                      style: FilledButton.styleFrom(
                        backgroundColor: kind == TezyukReturnKind.toliq
                            ? TezyukReturnTokens.error
                            : TezyukReturnTokens.primary,
                      ),
                      onPressed: () => Navigator.pop(context, true),
                      icon: const Icon(Icons.face, size: 18),
                      label: Text(expeditorLabel('Подтвердить', 'Tasdiqlash')),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _Box extends StatelessWidget {
  final String title;
  final List<Map<String, dynamic>> rows;
  final String empty;
  final bool tint;
  final ValueChanged<Map<String, dynamic>>? onUndo;
  const _Box({
    required this.title,
    required this.rows,
    this.empty = '',
    this.tint = false,
    this.onUndo,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(top: 8),
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: tint
            ? TezyukReturnTokens.primaryContainer.withValues(alpha: 0.35)
            : TezyukReturnTokens.surfaceLow,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: tint
              ? TezyukReturnTokens.primary.withValues(alpha: 0.4)
              : TezyukReturnTokens.outlineVariant,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            title,
            style: const TextStyle(
              fontSize: 11,
              fontWeight: FontWeight.w600,
              color: TezyukReturnTokens.primary,
            ),
          ),
          if (rows.isEmpty)
            Text(
              empty,
              style: const TextStyle(
                fontSize: 12,
                color: TezyukReturnTokens.onSurfaceVariant,
              ),
            )
          else
            for (final r in rows)
              Container(
                margin: const EdgeInsets.only(top: 6),
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  color: TezyukReturnTokens.surfaceLowest,
                  borderRadius: BorderRadius.circular(6),
                  border: Border.all(
                    color: TezyukReturnTokens.outlineVariant.withValues(
                      alpha: 0.6,
                    ),
                  ),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            '${r['name'] ?? ''}',
                            style: const TextStyle(fontWeight: FontWeight.w600),
                          ),
                        ),
                        if ((r['peresort']?.toString() ?? '').isNotEmpty)
                          TextButton(
                            onPressed: onUndo == null ? null : () => onUndo!(r),
                            style: TextButton.styleFrom(
                              visualDensity: VisualDensity.compact,
                              foregroundColor:
                                  TezyukReturnTokens.onTertiaryContainer,
                              backgroundColor:
                                  TezyukReturnTokens.tertiaryContainer,
                            ),
                            child: Text(expeditorLabel('Вернуть', 'Qaytarish')),
                          ),
                      ],
                    ),
                    if ((r['peresort']?.toString() ?? '').isNotEmpty)
                      Text(
                        '↳ ${r['peresort']}',
                        style: const TextStyle(
                          fontSize: 11,
                          color: TezyukReturnTokens.warning,
                        ),
                      ),
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            '${expeditorLabel('Кол-во', 'Soni')}: ${returnQtyText((r['qty'] as num?)?.toDouble() ?? 0)} ${expeditorLabel('шт', 'dona')} (${formatMoneySpaced((r['sum'] as num?)?.toDouble() ?? 0)})',
                            style: const TextStyle(
                              fontSize: 12,
                              color: TezyukReturnTokens.onSurfaceVariant,
                            ),
                          ),
                        ),
                        Text(
                          '${expeditorLabel('Сумма', 'Summa')}: ${formatMoneySpaced((r['cash'] as num?)?.toDouble() ?? 0)} ${_som()}',
                          style: const TextStyle(
                            fontSize: 12,
                            color: TezyukReturnTokens.onSurfaceVariant,
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
        ],
      ),
    );
  }
}

String _som() => expeditorLabel('сум', 'so\'m');

Widget _kv(String l, String r, {Color? color, bool bold = false}) {
  return Padding(
    padding: const EdgeInsets.symmetric(vertical: 2),
    child: Row(
      children: [
        Expanded(child: Text(l, style: TextStyle(fontSize: 12, color: color))),
        Text(
          r,
          style: TextStyle(
            fontWeight: bold ? FontWeight.w700 : FontWeight.w600,
            color: color,
          ),
        ),
      ],
    ),
  );
}
