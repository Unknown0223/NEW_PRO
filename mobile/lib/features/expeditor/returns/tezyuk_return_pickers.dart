import 'package:flutter/material.dart';

import '../../agent/orders/order_create_models.dart' show formatMoneySpaced;
import '../shared/tezyuk_expeditor_chrome.dart';
import 'expeditor_return_clients.pure.dart';
import 'tezyuk_return_tokens.dart';
import 'tezyuk_return_picker_bits.dart';

class TezyukReturnClientPicker extends StatelessWidget {
  final List<ReturnClientOption> clients;
  final ReturnClientOption? selected;
  final bool open;
  final String query;
  final ValueChanged<String> onQuery;
  final VoidCallback onToggle;
  final ValueChanged<ReturnClientOption> onSelect;
  final String? badge;
  final bool locked;

  const TezyukReturnClientPicker({
    super.key,
    required this.clients,
    required this.selected,
    required this.open,
    required this.query,
    required this.onQuery,
    required this.onToggle,
    required this.onSelect,
    this.badge,
    this.locked = false,
  });

  @override
  Widget build(BuildContext context) {
    final shown = searchReturnClients(clients, query);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Expanded(
              child: Text(
                locked
                    ? expeditorLabel('Клиент визита', 'Tashrif mijozi')
                    : expeditorLabel('Выберите клиента', 'Mijozni tanlang'),
                style: const TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                  color: TezyukReturnTokens.onSurfaceVariant,
                ),
              ),
            ),
            if (!locked)
              Text(
                expeditorLabel(
                  'Клиентов: ${shown.length}',
                  '${shown.length} ta mijoz',
                ),
                style: const TextStyle(
                  fontSize: 11,
                  color: TezyukReturnTokens.onSurfaceVariant,
                ),
              ),
          ],
        ),
        const SizedBox(height: 6),
        TezyukReturnDrop(
          onTap: locked ? null : onToggle,
          open: open && !locked,
          child: selected == null
              ? Text(expeditorLabel('Клиент не выбран', 'Mijoz tanlanmagan'))
              : Row(
                  children: [
                    TezyukReturnAvatar(name: selected!.name),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            selected!.name.isEmpty ? '—' : selected!.name,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              fontWeight: FontWeight.w600,
                              fontSize: 14,
                            ),
                          ),
                          if ([
                            selected!.address,
                            selected!.phone,
                          ].any((v) => (v ?? '').isNotEmpty))
                            Text(
                              [
                                if ((selected!.address ?? '').isNotEmpty)
                                  selected!.address,
                                if ((selected!.phone ?? '').isNotEmpty)
                                  selected!.phone,
                              ].join(' • '),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                fontSize: 12,
                                color: TezyukReturnTokens.onSurfaceVariant,
                              ),
                            ),
                        ],
                      ),
                    ),
                    if ((badge ?? '').isNotEmpty) TezyukReturnBadge(badge!),
                  ],
                ),
        ),
        if (open && !locked) ...[
          const SizedBox(height: 8),
          TezyukReturnSearch(
            hint: expeditorLabel(
              'Имя клиента, адрес или телефон...',
              'Mijoz nomi, manzil yoki telefon...',
            ),
            onChanged: onQuery,
          ),
          const SizedBox(height: 6),
          if (shown.isEmpty)
            TezyukReturnEmpty(
              expeditorLabel('Клиент не найден', 'Mijoz topilmadi'),
            )
          else
            for (final c in shown)
              TezyukReturnPickCard(
                selected: selected?.id == c.id,
                onTap: () => onSelect(c),
                child: Row(
                  children: [
                    Icon(
                      selected?.id == c.id
                          ? Icons.check_circle
                          : Icons.radio_button_unchecked,
                      size: 18,
                      color: selected?.id == c.id
                          ? TezyukReturnTokens.primary
                          : TezyukReturnTokens.onSurfaceVariant,
                    ),
                    const SizedBox(width: 8),
                    TezyukReturnAvatar(name: c.name, size: 36),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            c.name.isEmpty ? '—' : c.name,
                            style: const TextStyle(fontWeight: FontWeight.w600),
                          ),
                          Text(
                            [
                              if ((c.address ?? '').isNotEmpty) c.address,
                              if ((c.phone ?? '').isNotEmpty) c.phone,
                            ].join(' • '),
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
              ),
        ],
      ],
    );
  }
}

class TezyukReturnOrderPicker extends StatelessWidget {
  final String clientName;
  final List<Map<String, dynamic>> orders;
  final Map<String, dynamic>? selected;
  final bool open;
  final String query;
  final ValueChanged<String> onQuery;
  final VoidCallback onToggle;
  final ValueChanged<Map<String, dynamic>> onSelect;

  const TezyukReturnOrderPicker({
    super.key,
    required this.clientName,
    required this.orders,
    required this.selected,
    required this.open,
    required this.query,
    required this.onQuery,
    required this.onToggle,
    required this.onSelect,
  });

  String _desc(Map<String, dynamic> o) {
    final discount = (o['discount_sum'] as num?)?.toDouble() ?? 0;
    if (discount > 0) {
      return expeditorLabel(
        'Скидка ${formatMoneySpaced(discount)} сум',
        'Skidka ${formatMoneySpaced(discount)} so\'m',
      );
    }
    return expeditorLabel('Без скидки', 'Skidkasiz');
  }

  @override
  Widget build(BuildContext context) {
    final shown = searchReturnOrders(orders, query);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Expanded(
              child: Text(
                expeditorLabel('ID заказа', 'Zakaz ID'),
                style: const TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                  color: TezyukReturnTokens.onSurfaceVariant,
                ),
              ),
            ),
            Text(
              clientName.isEmpty
                  ? expeditorLabel('${shown.length} шт', '${shown.length} ta')
                  : '$clientName • ${expeditorLabel('${shown.length} шт', '${shown.length} ta')}',
              style: const TextStyle(
                fontSize: 11,
                color: TezyukReturnTokens.primary,
              ),
            ),
          ],
        ),
        const SizedBox(height: 6),
        TezyukReturnDrop(
          onTap: onToggle,
          open: open,
          child: selected == null
              ? Text(expeditorLabel('Заказ не выбран', 'Zakaz tanlanmagan'))
              : Row(
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            '#${selected!['number'] ?? selected!['id']} • '
                            '${returnOrderWhenLabel(selected!['created_at']?.toString(), today: DateTime.now(), uz: expeditorUiLocale() == 'uz')}',
                            style: const TextStyle(
                              fontWeight: FontWeight.w700,
                              fontSize: 12,
                            ),
                          ),
                          Text(
                            _desc(selected!),
                            style: const TextStyle(
                              fontSize: 12,
                              color: TezyukReturnTokens.onSurfaceVariant,
                            ),
                          ),
                        ],
                      ),
                    ),
                    Text(
                      '${formatMoneySpaced((selected!['total_sum'] as num?)?.toDouble() ?? 0)} ${expeditorLabel('сум', 'so\'m')}',
                      style: const TextStyle(
                        fontWeight: FontWeight.w700,
                        fontSize: 12,
                      ),
                    ),
                  ],
                ),
        ),
        if (open) ...[
          const SizedBox(height: 8),
          TezyukReturnSearch(
            hint: expeditorLabel(
              'Поиск по ID заказа...',
              'Zakaz ID bo\'yicha qidirish...',
            ),
            onChanged: onQuery,
          ),
          if (shown.isEmpty)
            TezyukReturnEmpty(
              expeditorLabel('Заказ не найден', 'Zakaz ID topilmadi'),
            )
          else
            for (final o in shown)
              TezyukReturnPickCard(
                selected: (selected?['id'] as num?)?.toInt() ==
                    (o['id'] as num?)?.toInt(),
                onTap: () => onSelect(o),
                child: Row(
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            '#${o['number'] ?? o['id']} • '
                            '${returnOrderWhenLabel(o['created_at']?.toString(), today: DateTime.now(), uz: expeditorUiLocale() == 'uz')}',
                            style: const TextStyle(fontWeight: FontWeight.w700),
                          ),
                          Text(
                            _desc(o),
                            style: const TextStyle(
                              fontSize: 12,
                              color: TezyukReturnTokens.onSurfaceVariant,
                            ),
                          ),
                        ],
                      ),
                    ),
                    Text(
                      '${formatMoneySpaced((o['total_sum'] as num?)?.toDouble() ?? 0)} ${expeditorLabel('сум', 'so\'m')}',
                    ),
                  ],
                ),
              ),
        ],
      ],
    );
  }
}


