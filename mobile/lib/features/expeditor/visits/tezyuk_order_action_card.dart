import 'package:flutter/material.dart';

import '../../agent/orders/order_create_models.dart' show formatMoneySpaced;
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';
import 'tezyuk_client_detail_sections.dart';
import 'tezyuk_visits_chrome.dart';

enum TzOrderActionTone { primary, warning, error, secondary, neutral }

class TzOrderAction {
  final String label;
  final TzOrderActionTone tone;
  final VoidCallback? onTap;

  const TzOrderAction(this.label, this.tone, this.onTap);
}

/// Buyurtma amallari kartochkasi (`orderActionCard`).
class TzOrderActionCard extends StatelessWidget {
  final String? orderNumber;
  final String title;
  final String? statusLabel;
  final double orderSum;
  final bool locked;
  final bool loading;
  final List<TzOrderAction> actions;
  final String? emptyText;
  final VoidCallback? onPayment;

  const TzOrderActionCard({
    super.key,
    required this.orderNumber,
    required this.title,
    required this.statusLabel,
    required this.orderSum,
    required this.locked,
    this.loading = false,
    this.actions = const [],
    this.emptyText,
    this.onPayment,
  });

  static (Color, Color) _colors(TzOrderActionTone t) => switch (t) {
        TzOrderActionTone.primary => (TzColors.primary, TzColors.onPrimary),
        TzOrderActionTone.warning =>
          (TzColors.warningContainer, TzColors.onWarningContainer),
        TzOrderActionTone.error =>
          (TzColors.errorContainer, TzColors.onErrorContainer),
        TzOrderActionTone.secondary =>
          (TzColors.secondaryContainer, TzColors.onSecondaryContainer),
        TzOrderActionTone.neutral =>
          (TzColors.surfaceContainer, TzColors.onSurfaceVariant),
      };

  Widget _lockBadge() => locked
      ? TzStatusPill(
          text: expeditorLabel('Сначала начните визит', 'Avval tashrifni boshlang'),
          icon: Icons.lock_outline,
          background: TzColors.surfaceContainer,
          foreground: TzColors.onSurfaceVariant,
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
        )
      : TzStatusPill(
          text: '${formatMoneySpaced(orderSum)} ${expeditorLabel('сум', 'so\'m')}',
          icon: Icons.lock_open_outlined,
          background: TzColors.successContainer,
          foreground: TzColors.onSuccessContainer,
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
        );

  Widget _divider() => const Padding(
        padding: EdgeInsets.only(bottom: TzSpace.sm),
        child: Divider(height: 1, thickness: 1, color: TzColors.outlineVariant),
      );

  @override
  Widget build(BuildContext context) {
    return TzLockableCard(
      locked: locked,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        if (orderNumber != null)
                          Text(
                            '#$orderNumber',
                            style:
                                TzText.monoSm.copyWith(color: TzColors.primary),
                          ),
                        if (statusLabel != null) ...[
                          const SizedBox(width: TzSpace.sm),
                          Flexible(
                            child: TzStatusPill(
                              text: statusLabel!,
                              background: TzColors.secondaryContainer,
                              foreground: TzColors.onSecondaryContainer,
                            ),
                          ),
                        ],
                      ],
                    ),
                    Text(title, style: TzText.titleLg),
                  ],
                ),
              ),
              const SizedBox(width: TzSpace.sm),
              Flexible(child: _lockBadge()),
            ],
          ),
          if (loading) ...[
            const SizedBox(height: TzSpace.md),
            const Center(
              child: SizedBox(
                width: 22,
                height: 22,
                child: CircularProgressIndicator(
                  strokeWidth: 2,
                  color: TzColors.primary,
                ),
              ),
            ),
          ] else if (actions.isNotEmpty) ...[
            const SizedBox(height: TzSpace.md),
            IgnorePointer(
              ignoring: locked,
              child: Row(
                children: [
                  for (var i = 0; i < actions.length; i++) ...[
                    if (i > 0) const SizedBox(width: TzSpace.sm),
                    Expanded(child: _actionButton(actions[i])),
                  ],
                ],
              ),
            ),
          ] else if (emptyText != null) ...[
            const SizedBox(height: TzSpace.md),
            Text(
              emptyText!,
              style: TzText.bodySm.copyWith(color: TzColors.onSurfaceVariant),
            ),
          ],
          if (onPayment != null) ...[
            const SizedBox(height: TzSpace.md),
            _divider(),
            IgnorePointer(
              ignoring: locked,
              child: TzActionButton(
                label: expeditorLabel('Добавить оплату', 'To\'lov qo\'shish'),
                textStyle: TzText.labelMd,
                onTap: onPayment,
                background: TzColors.surfaceLowest,
                foreground: TzColors.primary,
                border: const BorderSide(color: TzColors.outlineVariant),
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _actionButton(TzOrderAction a) {
    final (bg, fg) = _colors(a.tone);
    return TzActionButton(
      label: a.label,
      textStyle: TzText.labelMd,
      onTap: a.onTap,
      background: bg,
      foreground: fg,
    );
  }
}
