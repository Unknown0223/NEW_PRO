import 'package:flutter/material.dart';

import '../theme/generated/salec_tokens.dart';

enum SalecStatusTone { success, warning, danger, info, neutral }

class SalecStatusBadge extends StatelessWidget {
  const SalecStatusBadge({
    super.key,
    required this.label,
    this.tone = SalecStatusTone.neutral,
  });

  final String label;
  final SalecStatusTone tone;

  Color get _fg {
    switch (tone) {
      case SalecStatusTone.success:
        return SalecTokens.statusSuccess;
      case SalecStatusTone.warning:
        return SalecTokens.statusWarning;
      case SalecStatusTone.danger:
        return SalecTokens.statusDanger;
      case SalecStatusTone.info:
        return SalecTokens.statusInfo;
      case SalecStatusTone.neutral:
        return SalecTokens.textSecondary;
    }
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: _fg.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: _fg.withValues(alpha: 0.35)),
      ),
      child: Text(
        label,
        style: TextStyle(
          fontSize: 12,
          fontWeight: FontWeight.w600,
          color: _fg,
        ),
      ),
    );
  }
}
