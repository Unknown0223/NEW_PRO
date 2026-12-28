import 'package:flutter/material.dart';

import '../../agent/orders/order_create_models.dart' show formatMoneySpaced;
import '../shared/tezyuk_expeditor_chrome.dart';
import 'tezyuk_return_tokens.dart';

String _som() => expeditorLabel('сум', 'so\'m');

String _pcs() => expeditorLabel('шт', 'dona');

class TezyukReturnSkidka extends StatelessWidget {
  final int pct;
  final double amount;
  const TezyukReturnSkidka({
    super.key,
    required this.pct,
    required this.amount,
  });

  @override
  Widget build(BuildContext context) {
    if (pct <= 0 && amount <= 0) return const SizedBox.shrink();
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: TezyukReturnTokens.tertiaryContainer.withValues(alpha: 0.4),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: TezyukReturnTokens.outlineVariant),
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  pct > 0
                      ? expeditorLabel(
                          'Скидка заказа ($pct%)',
                          'Zakaz skidkasi ($pct%)',
                        )
                      : expeditorLabel('Скидка заказа', 'Zakaz skidkasi'),
                  style: const TextStyle(fontWeight: FontWeight.w600),
                ),
                Text(
                  expeditorLabel(
                    'Вычитается из суммы возврата',
                    'Qaytarish summasidan chegiriladi',
                  ),
                  style: const TextStyle(
                    fontSize: 12,
                    color: TezyukReturnTokens.onSurfaceVariant,
                  ),
                ),
              ],
            ),
          ),
          Text(
            '-${formatMoneySpaced(amount)} ${_som()}',
            style: const TextStyle(
              fontWeight: FontWeight.w700,
              color: TezyukReturnTokens.error,
            ),
          ),
        ],
      ),
    );
  }
}

class TezyukReturnTotals extends StatelessWidget {
  final double saleQty;
  final double sale;
  final int skidkaPct;
  final double skidka;
  final double bonusQty;
  final double bonusCash;
  final double debt;
  final double grand;

  const TezyukReturnTotals({
    super.key,
    required this.saleQty,
    required this.sale,
    required this.skidkaPct,
    required this.skidka,
    required this.bonusQty,
    required this.bonusCash,
    required this.debt,
    required this.grand,
  });

  @override
  Widget build(BuildContext context) {
    Widget row(String l, String r, {Color? color, bool bold = false}) =>
        Padding(
          padding: const EdgeInsets.symmetric(vertical: 2),
          child: Row(
            children: [
              Expanded(
                child: Text(
                  l,
                  style: TextStyle(
                    fontSize: 12,
                    color: color ?? TezyukReturnTokens.onSurfaceVariant,
                    fontWeight: bold ? FontWeight.w600 : FontWeight.w400,
                  ),
                ),
              ),
              Text(
                r,
                style: TextStyle(
                  fontWeight: bold ? FontWeight.w700 : FontWeight.w600,
                  color: color ?? TezyukReturnTokens.onSurface,
                  fontSize: bold ? 14 : 12,
                ),
              ),
            ],
          ),
        );
    final bonusParts = <String>[
      if (bonusQty > 0)
        '${bonusQty == bonusQty.roundToDouble() ? bonusQty.toInt() : bonusQty} ${_pcs()}',
      if (bonusCash > 0) '+${formatMoneySpaced(bonusCash)} ${_som()}',
    ];
    return Container(
      padding: const EdgeInsets.all(12),
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        color: TezyukReturnTokens.surfaceLowest,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: TezyukReturnTokens.outlineVariant),
      ),
      child: Column(
        children: [
          row(
            expeditorLabel('Основной возврат', 'Asosiy qaytarish'),
            saleQty > 0
                ? '${saleQty == saleQty.roundToDouble() ? saleQty.toInt() : saleQty} ${_pcs()} • ${formatMoneySpaced(sale)} ${_som()}'
                : '${formatMoneySpaced(sale)} ${_som()}',
          ),
          if (skidka > 0)
            row(
              skidkaPct > 0
                  ? expeditorLabel(
                      'Скидка ($skidkaPct%)',
                      'Skidka ($skidkaPct%)',
                    )
                  : expeditorLabel('Скидка', 'Skidka'),
              '-${formatMoneySpaced(skidka)} ${_som()}',
              color: TezyukReturnTokens.error,
            ),
          row(
            expeditorLabel('Бонус (шт / сумма)', 'Bonus (dona / summa)'),
            bonusParts.isEmpty ? '0 ${_pcs()}' : bonusParts.join(' • '),
            color: TezyukReturnTokens.primary,
          ),
          if (debt > 0)
            Container(
              margin: const EdgeInsets.symmetric(vertical: 4),
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
              decoration: BoxDecoration(
                color: TezyukReturnTokens.tertiaryContainer,
                borderRadius: BorderRadius.circular(6),
                border: Border.all(color: TezyukReturnTokens.warning),
              ),
              child: row(
                expeditorLabel(
                  'Недостача бонуса (в долг клиента)',
                  'Bonus kamomadi (Mijoz qarzdorligiga)',
                ),
                '${formatMoneySpaced(debt)} ${_som()}',
                color: TezyukReturnTokens.error,
              ),
            ),
          const Divider(),
          row(
            expeditorLabel('Итого возврат', 'Jami qaytarish'),
            '${formatMoneySpaced(grand)} ${_som()}',
            color: TezyukReturnTokens.primary,
            bold: true,
          ),
        ],
      ),
    );
  }
}

class TezyukReturnReasons extends StatelessWidget {
  final String reason;
  final bool busy;
  final ValueChanged<String> onSelect;
  const TezyukReturnReasons({
    super.key,
    required this.reason,
    required this.busy,
    required this.onSelect,
  });

  static String _label(String value) {
    switch (value) {
      case 'Nuqsonli':
        return expeditorLabel('Брак', 'Nuqsonli');
      case 'Noto\'g\'ri':
        return expeditorLabel('Неверный', 'Noto\'g\'ri');
      case 'Ortiqcha':
        return expeditorLabel('Излишек', 'Ortiqcha');
      case 'Peresort':
        return expeditorLabel('Пересорт', 'Peresort');
      default:
        return value;
    }
  }

  @override
  Widget build(BuildContext context) {
    const items = ['Nuqsonli', 'Noto\'g\'ri', 'Ortiqcha', 'Peresort'];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          expeditorLabel('Причина (обязательно)', 'Sabab (majburiy)'),
          style: const TextStyle(
            fontSize: 12,
            fontWeight: FontWeight.w600,
            color: TezyukReturnTokens.onSurfaceVariant,
          ),
        ),
        const SizedBox(height: 8),
        GridView.count(
          crossAxisCount: 2,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          mainAxisSpacing: 8,
          crossAxisSpacing: 8,
          childAspectRatio: 3.4,
          children: [
            for (final value in items)
              InkWell(
                onTap: busy ? null : () => onSelect(value),
                child: Container(
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: reason == value
                        ? TezyukReturnTokens.primary
                        : TezyukReturnTokens.surfaceLow,
                    borderRadius: BorderRadius.circular(12),
                    border: reason == value
                        ? null
                        : Border.all(color: TezyukReturnTokens.outlineVariant),
                  ),
                  child: Text(
                    _label(value),
                    style: TextStyle(
                      fontWeight: FontWeight.w600,
                      fontSize: 12,
                      color: reason == value
                          ? Colors.white
                          : TezyukReturnTokens.onSurface,
                    ),
                  ),
                ),
              ),
          ],
        ),
      ],
    );
  }
}
