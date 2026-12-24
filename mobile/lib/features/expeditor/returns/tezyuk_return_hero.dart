import 'package:flutter/material.dart';

import '../../agent/orders/order_create_models.dart' show formatMoneySpaced;
import '../shared/tezyuk_expeditor_chrome.dart';
import 'tezyuk_return_form.pure.dart';
import 'tezyuk_return_tokens.dart';

/// To'liq vozvrat: tanlangan zakaz kartasi (Stitch `to_liq_vozvrat`).
class TezyukReturnFullHero extends StatelessWidget {
  final Map<String, dynamic> order;
  final String clientName;
  final Map<String, dynamic>? composition;

  const TezyukReturnFullHero({
    super.key,
    required this.order,
    required this.clientName,
    this.composition,
  });

  @override
  Widget build(BuildContext context) {
    var qty = 0.0;
    for (final raw in (composition?['items'] as List?) ?? const []) {
      qty += ((raw as Map)['max_qty'] as num?)?.toDouble() ?? 0;
    }
    final sum = (order['total_sum'] as num?)?.toDouble() ?? 0;
    final money =
        '${formatMoneySpaced(sum)} ${expeditorLabel('сум', 'so\'m')}';
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: TezyukReturnTokens.primary,
        borderRadius: BorderRadius.circular(16),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  expeditorLabel(
                    'Заказ на полный возврат',
                    'To\'liq qaytariladigan zakaz',
                  ),
                  style: const TextStyle(color: Colors.white70),
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(999),
                ),
                child: const Text(
                  '100%',
                  style: TextStyle(
                    color: TezyukReturnTokens.primary,
                    fontWeight: FontWeight.w700,
                    fontSize: 12,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 6),
          Text(
            '#${order['number'] ?? order['id']} • $clientName',
            style: const TextStyle(
              color: Colors.white,
              fontWeight: FontWeight.w700,
              fontSize: 20,
            ),
          ),
          Text(
            qty > 0
                ? '${returnQtyText(qty)} ${expeditorLabel('шт', 'dona')} • $money'
                : money,
            style: const TextStyle(color: Colors.white),
          ),
        ],
      ),
    );
  }
}
