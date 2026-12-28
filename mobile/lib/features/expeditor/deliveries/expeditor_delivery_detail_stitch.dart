import 'package:flutter/material.dart';

import '../../agent/orders/order_create_models.dart' show formatMoneySpaced;
import '../expeditor_status_labels.dart';
import '../queue/tz_expeditor_ui.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';

String _money(dynamic v) =>
    formatMoneySpaced((v is num ? v : num.tryParse('$v') ?? 0).toDouble());

String _deliveryStatusOption(String s) => s == 'delivered'
    ? expeditorLabel('Доставлено (с Face ID)', 'Yetkazildi (Face ID bilan)')
    : expeditorStatusLabel(s);

/// Stitch `yetkazib_berish` «Tekshiruv» oynasi — buyurtma tafsiloti tanasi.
class DeliveryDetailStitchBody extends StatefulWidget {
  final Map<String, dynamic> order;
  final String currency;
  final bool busy;
  final bool fingerprintRequired;
  final double paidConfirmed;
  final double paidPending;
  final List<Map<String, dynamic>> pendingPayments;
  final VoidCallback? onOpenMap;
  final VoidCallback? onUpdateLocation;
  final ValueChanged<String> onSetStatus;
  final VoidCallback? onPay;
  final VoidCallback? onPartialReturn;

  const DeliveryDetailStitchBody({
    super.key,
    required this.order,
    required this.currency,
    required this.busy,
    required this.fingerprintRequired,
    required this.paidConfirmed,
    required this.paidPending,
    required this.pendingPayments,
    required this.onSetStatus,
    this.onOpenMap,
    this.onUpdateLocation,
    this.onPay,
    this.onPartialReturn,
  });

  @override
  State<DeliveryDetailStitchBody> createState() =>
      _DeliveryDetailStitchBodyState();
}

class _DeliveryDetailStitchBodyState extends State<DeliveryDetailStitchBody> {
  String? _selected;

  List<String> get _next =>
      (widget.order['allowed_next_statuses'] as List?)
          ?.map((e) => e.toString())
          .toList() ??
      const [];

  @override
  Widget build(BuildContext context) {
    final o = widget.order;
    final client = Map<String, dynamic>.from(o['client'] as Map? ?? {});
    final items = (o['items'] as List?)?.cast<Map>() ?? [];
    final next = _next;
    final selected =
        next.contains(_selected) ? _selected : (next.isEmpty ? null : next.first);
    final muted = TzText.bodySm.copyWith(color: TzColors.onSurfaceVariant);
    final address = [client['address'], client['city'], client['zone']]
        .whereType<String>()
        .where((s) => s.isNotEmpty)
        .join(', ');
    final cur = widget.currency;

    return Column(
      children: [
        Expanded(
          child: ListView(
            padding: const EdgeInsets.fromLTRB(
              TzSpace.page,
              TzSpace.lg,
              TzSpace.page,
              TzSpace.lg,
            ),
            children: [
              Container(
                padding: const EdgeInsets.all(TzSpace.lg),
                decoration: tzOutlined(),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(
                          child: Text(
                            client['name']?.toString() ?? '—',
                            style: TzText.titleLg,
                          ),
                        ),
                        const SizedBox(width: TzSpace.sm),
                        Text(
                          _money(o['total_sum']),
                          style: TzText.monoMd,
                        ),
                      ],
                    ),
                    if (client['phone'] != null)
                      Text('Tel: ${client['phone']}', style: muted),
                    if (address.isNotEmpty) Text(address, style: muted),
                    if (widget.paidConfirmed > 0)
                      Text(
                        '${expeditorLabel('Подтверждённая оплата', 'Tasdiqlangan to\'lov')}: '
                        '${_money(widget.paidConfirmed)} $cur',
                        style: muted,
                      ),
                    if (widget.paidPending > 0)
                      Text(
                        '${expeditorLabel('Ожидает подтверждения', 'Tasdiq kutilmoqda')}: '
                        '${_money(widget.paidPending)} $cur',
                        style: TzText.bodySm.copyWith(color: TzColors.warning),
                      ),
                    for (final p in widget.pendingPayments)
                      Padding(
                        padding: const EdgeInsets.only(top: 6),
                        child: Row(
                          children: [
                            const Icon(
                              Icons.hourglass_top,
                              size: 18,
                              color: TzColors.warning,
                            ),
                            const SizedBox(width: TzSpace.sm),
                            Expanded(
                              child: Text(
                                expeditorPaymentWorkflowLabel(
                                  p['workflow_status']?.toString() ?? '',
                                ),
                                style: TzText.bodySm,
                              ),
                            ),
                            Text(
                              '${_money(p['amount'])} $cur',
                              style: TzText.monoSm,
                            ),
                          ],
                        ),
                      ),
                    if (widget.onOpenMap != null ||
                        widget.onUpdateLocation != null) ...[
                      const SizedBox(height: TzSpace.md),
                      Row(
                        children: [
                          if (widget.onOpenMap != null)
                            Expanded(
                              child: TzActionButton(
                                label: expeditorLabel('Открыть на карте', 'Xaritada ochish'),
                                icon: Icons.map_outlined,
                                filled: false,
                                textStyle: TzText.labelMd,
                                onTap: widget.busy ? null : widget.onOpenMap,
                              ),
                            ),
                          if (widget.onOpenMap != null &&
                              widget.onUpdateLocation != null)
                            const SizedBox(width: TzSpace.sm),
                          if (widget.onUpdateLocation != null)
                            Expanded(
                              child: TzActionButton(
                                label: expeditorLabel('Обновить координаты', 'Koordinatani yangilash'),
                                icon: Icons.my_location,
                                filled: false,
                                textStyle: TzText.labelMd,
                                onTap: widget.busy ? null : widget.onUpdateLocation,
                              ),
                            ),
                        ],
                      ),
                    ],
                  ],
                ),
              ),
              const SizedBox(height: TzSpace.md),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: TzSpace.lg),
                decoration: tzOutlined(),
                child: Column(
                  children: [
                    if (items.isEmpty)
                      Padding(
                        padding: const EdgeInsets.symmetric(vertical: 14),
                        child: Text(
                          expeditorLabel('Нет товаров', 'Mahsulot yo\'q'),
                          style: muted,
                        ),
                      ),
                    for (var i = 0; i < items.length; i++)
                      _ItemRow(
                        item: Map<String, dynamic>.from(items[i]),
                        divider: i > 0,
                      ),
                  ],
                ),
              ),
              if (next.isNotEmpty) ...[
                const SizedBox(height: TzSpace.md),
                Text(
                  expeditorLabel('Изменить статус заказа', 'Zakaz holatini o\'zgartirish'),
                  style: TzText.labelMd.copyWith(color: TzColors.onSurfaceVariant),
                ),
                const SizedBox(height: 4),
                Container(
                  height: 44,
                  padding: const EdgeInsets.symmetric(horizontal: TzSpace.md),
                  decoration: tzOutlined(
                    radius: TzRadius.md,
                    color: TzColors.surfaceLow,
                  ),
                  child: DropdownButtonHideUnderline(
                    child: DropdownButton<String>(
                      value: selected,
                      isExpanded: true,
                      style: TzText.labelMd,
                      borderRadius: BorderRadius.circular(TzRadius.md),
                      items: [
                        for (final s in next)
                          DropdownMenuItem(
                            value: s,
                            child: Text(_deliveryStatusOption(s)),
                          ),
                      ],
                      onChanged: widget.busy
                          ? null
                          : (v) => setState(() => _selected = v),
                    ),
                  ),
                ),
                if (widget.fingerprintRequired)
                  Padding(
                    padding: const EdgeInsets.only(top: 6),
                    child: Text(
                      expeditorLabel(
                        'Для статуса «Доставлено» требуется отпечаток',
                        '«Yetkazildi» uchun barmoq izi talab qilinadi',
                      ),
                      style: TzText.bodySm.copyWith(color: TzColors.warning),
                    ),
                  ),
              ],
            ],
          ),
        ),
        _BottomActions(
          busy: widget.busy,
          onPartialReturn: widget.onPartialReturn,
          onPay: widget.onPay,
          onConfirm: selected == null ? null : () => widget.onSetStatus(selected),
        ),
      ],
    );
  }
}

class _ItemRow extends StatelessWidget {
  final Map<String, dynamic> item;
  final bool divider;
  const _ItemRow({required this.item, required this.divider});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 10),
      decoration: divider
          ? const BoxDecoration(
              border: Border(top: BorderSide(color: TzColors.outlineVariant)),
            )
          : null,
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(item['product_name']?.toString() ?? '—', style: TzText.bodyMd),
                Text(
                  '${item['qty']} × ${_money(item['price'])}',
                  style: TzText.bodySm.copyWith(color: TzColors.onSurfaceVariant),
                ),
              ],
            ),
          ),
          const SizedBox(width: TzSpace.sm),
          Text(
            _money(item['total']),
            style: TzText.monoSm.copyWith(color: TzColors.onSurfaceVariant),
          ),
        ],
      ),
    );
  }
}

class _BottomActions extends StatelessWidget {
  final bool busy;
  final VoidCallback? onPartialReturn;
  final VoidCallback? onPay;
  final VoidCallback? onConfirm;

  const _BottomActions({
    required this.busy,
    this.onPartialReturn,
    this.onPay,
    this.onConfirm,
  });

  @override
  Widget build(BuildContext context) {
    if (onPartialReturn == null && onPay == null && onConfirm == null) {
      return const SizedBox.shrink();
    }
    return Container(
      decoration: const BoxDecoration(
        color: TzColors.surfaceLowest,
        border: Border(top: BorderSide(color: TzColors.outlineVariant)),
      ),
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.all(TzSpace.lg),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (onPay != null) ...[
                TzActionButton(
                  label: expeditorLabel('Отправить заявку на оплату', 'To\'lov arizasi yuborish'),
                  icon: Icons.payments_outlined,
                  filled: false,
                  minHeight: 48,
                  onTap: busy ? null : onPay,
                ),
                const SizedBox(height: TzSpace.sm),
              ],
              Row(
                children: [
                  if (onPartialReturn != null)
                    Expanded(
                      child: TzActionButton(
                        label: expeditorLabel('Частичный возврат', 'Qisman qaytarish'),
                        filled: false,
                        foreground: TzColors.error,
                        minHeight: 48,
                        onTap: busy ? null : onPartialReturn,
                      ),
                    ),
                  if (onPartialReturn != null && onConfirm != null)
                    const SizedBox(width: TzSpace.sm),
                  if (onConfirm != null)
                    Expanded(
                      child: TzActionButton(
                        label: busy
                            ? '...'
                            : expeditorLabel('Подтвердить', 'Tasdiqlash'),
                        minHeight: 48,
                        onTap: busy ? null : onConfirm,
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
