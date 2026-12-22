import 'package:flutter/material.dart';

import '../theme/generated/salec_tokens.dart';

enum SalecButtonVariant { filled, outlined, text }

/// Shared action button — always uses [SalecTokens.actionPrimary], never role cover greens.
class SalecButton extends StatelessWidget {
  const SalecButton({
    super.key,
    required this.onPressed,
    required this.child,
    this.variant = SalecButtonVariant.filled,
    this.expanded = false,
  });

  final VoidCallback? onPressed;
  final Widget child;
  final SalecButtonVariant variant;
  final bool expanded;

  @override
  Widget build(BuildContext context) {
    final Widget button;
    switch (variant) {
      case SalecButtonVariant.filled:
        button = FilledButton(
          onPressed: onPressed,
          style: FilledButton.styleFrom(
            backgroundColor: SalecTokens.actionPrimary,
            foregroundColor: SalecTokens.actionOnPrimary,
            disabledBackgroundColor: SalecTokens.actionDisabledBg,
            disabledForegroundColor: SalecTokens.actionDisabledFg,
            minimumSize: const Size(64, 48),
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
          ),
          child: child,
        );
      case SalecButtonVariant.outlined:
        button = OutlinedButton(
          onPressed: onPressed,
          style: OutlinedButton.styleFrom(
            foregroundColor: SalecTokens.actionPrimary,
            side: const BorderSide(color: SalecTokens.actionPrimary),
            minimumSize: const Size(64, 48),
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
          ),
          child: child,
        );
      case SalecButtonVariant.text:
        button = TextButton(
          onPressed: onPressed,
          style: TextButton.styleFrom(
            foregroundColor: SalecTokens.actionPrimary,
            minimumSize: const Size(64, 48),
          ),
          child: child,
        );
    }
    if (!expanded) return button;
    return SizedBox(width: double.infinity, child: button);
  }
}
