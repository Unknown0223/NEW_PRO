import 'package:flutter/material.dart';

import '../../agent/orders/order_create_models.dart' show formatMoneySpaced;
import '../shared/tezyuk_expeditor_chrome.dart';
import 'tezyuk_return_form.pure.dart';
import 'tezyuk_return_picker_bits.dart';
import 'tezyuk_return_tokens.dart';

class TezyukReturnItemCard extends StatelessWidget {
  final Map<String, dynamic> product;
  final double qty;
  final double cash;
  final bool sumMode;
  final String? peresortName;
  final bool locked;
  final bool bonus;
  final bool busy;
  final ValueChanged<double> onQty;
  final ValueChanged<double> onCash;
  final ValueChanged<bool> onMode;
  final VoidCallback onMagnet;
  final VoidCallback onPeresort;
  final VoidCallback onUndo;

  const TezyukReturnItemCard({
    super.key,
    required this.product,
    required this.qty,
    required this.cash,
    required this.sumMode,
    required this.peresortName,
    required this.locked,
    this.bonus = false,
    required this.busy,
    required this.onQty,
    required this.onCash,
    required this.onMode,
    required this.onMagnet,
    required this.onPeresort,
    required this.onUndo,
  });

  @override
  Widget build(BuildContext context) {
    final max = (product['max_qty'] as num?)?.toDouble() ?? 0;
    final price = (product['price'] as num?)?.toDouble() ?? 0;
    final chosen = (peresortName ?? '').isNotEmpty;
    final remQty = locked
        ? 0.0
        : (max - qty - (price > 0 ? cash / price : 0)).clamp(0, max).toDouble();
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: chosen
            ? TezyukReturnTokens.tertiaryContainer
            : TezyukReturnTokens.surfaceLowest,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: chosen
              ? TezyukReturnTokens.warning
              : TezyukReturnTokens.outlineVariant,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              _ProdAvatar('${product['name'] ?? ''}'),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      '${product['name'] ?? ''}',
                      style: TextStyle(
                        fontWeight: FontWeight.w600,
                        color: chosen
                            ? TezyukReturnTokens.onTertiaryContainer
                            : TezyukReturnTokens.onSurface,
                      ),
                    ),
                    if (chosen)
                      Text(
                        '↳ $peresortName',
                        style: const TextStyle(
                          fontSize: 11,
                          color: TezyukReturnTokens.onTertiaryContainer,
                        ),
                      ),
                    if (bonus)
                      Text(
                        '${expeditorLabel('Макс', 'Maks')}: ${returnQtyText(max)} ${_pcs()} • ${formatMoneySpaced(max * price)} ${_som()}',
                        style: const TextStyle(
                          fontSize: 12,
                          color: TezyukReturnTokens.onSurfaceVariant,
                        ),
                      ),
                  ],
                ),
              ),
              _SqIcon(
                icon: Icons.swap_horiz,
                onTap: busy ? null : onPeresort,
                bg: chosen
                    ? TezyukReturnTokens.warning
                    : TezyukReturnTokens.surfaceLow,
                fg: chosen ? Colors.white : TezyukReturnTokens.secondary,
              ),
              if (chosen) ...[
                const SizedBox(width: 4),
                _SqIcon(
                  icon: Icons.undo,
                  onTap: busy ? null : onUndo,
                  bg: TezyukReturnTokens.surfaceLowest,
                  fg: TezyukReturnTokens.onTertiaryContainer,
                  border: TezyukReturnTokens.warning.withValues(alpha: 0.5),
                ),
              ],
            ],
          ),
          const SizedBox(height: 8),
          Row(
            children: [
              _Mode(sumMode: sumMode, locked: locked, onMode: onMode),
              const Spacer(),
              if (!sumMode)
                _Stepper(
                  value: qty,
                  max: max,
                  busy: busy,
                  locked: locked,
                  onChanged: onQty,
                )
              else
                SizedBox(
                  width: 110,
                  child: TezyukReturnSumField(
                    cash: cash,
                    enabled: !busy && !locked,
                    onCash: onCash,
                  ),
                ),
              const SizedBox(width: 6),
              TezyukReturnMagnet(onTap: busy ? null : onMagnet),
            ],
          ),
          const Divider(height: 16),
          Text(
            '${expeditorLabel('Шт', 'Dona')}: ${returnQtyText(qty)} (${formatMoneySpaced(qty * price)}) • ${expeditorLabel('Сумма', 'Summa')}: ${formatMoneySpaced(cash)} ${_som()}',
            style: const TextStyle(
              fontSize: 12,
              color: TezyukReturnTokens.onSurfaceVariant,
            ),
          ),
          Text(
            '${expeditorLabel('Остаток', 'Qoldiq')}: ${returnQtyText(remQty)} ${_pcs()} (${formatMoneySpaced(remQty * price)} ${_som()})',
            style: const TextStyle(
              fontSize: 12,
              color: TezyukReturnTokens.onSurfaceVariant,
            ),
          ),
        ],
      ),
    );
  }
}

class _Mode extends StatelessWidget {
  final bool sumMode;
  final bool locked;
  final ValueChanged<bool> onMode;
  const _Mode({
    required this.sumMode,
    required this.locked,
    required this.onMode,
  });

  @override
  Widget build(BuildContext context) {
    Widget chip(String label, bool sum) {
      final on = sumMode == sum;
      return InkWell(
        onTap: locked ? null : () => onMode(sum),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
          decoration: BoxDecoration(
            color: on ? TezyukReturnTokens.surfaceLowest : Colors.transparent,
            borderRadius: BorderRadius.circular(6),
          ),
          child: Text(
            label,
            style: TextStyle(
              fontSize: 11,
              fontWeight: FontWeight.w600,
              color: on
                  ? TezyukReturnTokens.primary
                  : TezyukReturnTokens.onSurfaceVariant,
            ),
          ),
        ),
      );
    }

    return Container(
      padding: const EdgeInsets.all(2),
      decoration: BoxDecoration(
        color: TezyukReturnTokens.surfaceContainer,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Row(
        children: [
          chip(expeditorLabel('Шт', 'Dona'), false),
          chip(expeditorLabel('Сумма', 'Summa'), true),
        ],
      ),
    );
  }
}

String _pcs() => expeditorLabel('шт', 'dona');

String _som() => expeditorLabel('сум', 'so\'m');

class _Stepper extends StatelessWidget {
  final double value;
  final double max;
  final bool busy;
  final bool locked;
  final ValueChanged<double> onChanged;
  const _Stepper({
    required this.value,
    required this.max,
    required this.busy,
    required this.locked,
    required this.onChanged,
  });

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        _Sq(
          label: '-',
          onTap:
              busy || locked || value <= 0 ? null : () => onChanged(value - 1),
        ),
        SizedBox(
          width: 28,
          child: Text(
            returnQtyText(value),
            textAlign: TextAlign.center,
            style: const TextStyle(fontWeight: FontWeight.w700),
          ),
        ),
        _Sq(
          label: '+',
          onTap: busy || locked || value >= max
              ? null
              : () => onChanged(value + 1),
        ),
      ],
    );
  }
}

class _Sq extends StatelessWidget {
  final String label;
  final VoidCallback? onTap;
  const _Sq({required this.label, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      child: Container(
        width: 32,
        height: 32,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: TezyukReturnTokens.surfaceLowest,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: TezyukReturnTokens.outlineVariant),
        ),
        child: Text(label, style: const TextStyle(fontWeight: FontWeight.w700)),
      ),
    );
  }
}

class _SqIcon extends StatelessWidget {
  final IconData icon;
  final VoidCallback? onTap;
  final Color bg;
  final Color fg;
  final Color? border;
  const _SqIcon({
    required this.icon,
    required this.onTap,
    required this.bg,
    required this.fg,
    this.border,
  });

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(12),
      child: Container(
        width: 32,
        height: 32,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: bg,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(
            color: border ?? TezyukReturnTokens.outlineVariant,
          ),
        ),
        child: Icon(icon, size: 18, color: fg),
      ),
    );
  }
}

class _ProdAvatar extends StatelessWidget {
  final String name;
  const _ProdAvatar(this.name);

  @override
  Widget build(BuildContext context) {
    final letter = name.trim().isEmpty ? '?' : name.trim()[0].toUpperCase();
    return Container(
      width: 40,
      height: 40,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: TezyukReturnTokens.surfaceLow,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: TezyukReturnTokens.outlineVariant),
      ),
      child: Text(letter, style: const TextStyle(fontWeight: FontWeight.w700)),
    );
  }
}
