import 'package:flutter/material.dart';

import '../theme/generated/salec_tokens.dart';
import 'salec_button.dart';

/// Shared confirm / alert dialog chrome (Stage 4 contract).
Future<bool?> showSalecConfirmDialog({
  required BuildContext context,
  required String title,
  String? message,
  String confirmLabel = 'OK',
  String cancelLabel = 'Отмена',
}) {
  return showDialog<bool>(
    context: context,
    builder: (ctx) {
      return AlertDialog(
        backgroundColor: SalecTokens.surfaceCard,
        title: Text(
          title,
          style: const TextStyle(
            color: SalecTokens.textPrimary,
            fontWeight: FontWeight.w700,
            fontSize: 18,
          ),
        ),
        content: message == null
            ? null
            : Text(
                message,
                style: const TextStyle(
                  color: SalecTokens.textSecondary,
                  fontSize: 14,
                ),
              ),
        actions: [
          SalecButton(
            variant: SalecButtonVariant.text,
            onPressed: () => Navigator.of(ctx).pop(false),
            child: Text(cancelLabel),
          ),
          SalecButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            child: Text(confirmLabel),
          ),
        ],
      );
    },
  );
}
