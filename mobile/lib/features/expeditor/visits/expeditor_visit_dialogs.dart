import 'package:flutter/material.dart';

import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';

/// Vizit tasdiqlash oynasi (yakunlash / bekor qilish / holat).
Future<bool?> showExpeditorVisitConfirm(
  BuildContext context, {
  required IconData icon,
  required Color iconColor,
  required String title,
  required String message,
  required String confirmText,
  required Color confirmColor,
}) {
  return showDialog<bool>(
    context: context,
    builder: (ctx) => Dialog(
      backgroundColor: TzColors.surfaceLowest,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(TzRadius.lg),
      ),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(20, 28, 20, 20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 56,
              height: 56,
              decoration: BoxDecoration(color: iconColor, shape: BoxShape.circle),
              child: Icon(icon, color: Colors.white, size: 30),
            ),
            const SizedBox(height: TzSpace.lg),
            Text(title, textAlign: TextAlign.center, style: TzText.headlineMd),
            const SizedBox(height: TzSpace.sm),
            Text(
              message,
              textAlign: TextAlign.center,
              style: TzText.bodyMd.copyWith(color: TzColors.onSurfaceVariant),
            ),
            const SizedBox(height: 20),
            SizedBox(
              width: double.infinity,
              child: FilledButton(
                style: FilledButton.styleFrom(backgroundColor: confirmColor),
                onPressed: () => Navigator.pop(ctx, true),
                child: Text(confirmText),
              ),
            ),
            const SizedBox(height: TzSpace.sm),
            SizedBox(
              width: double.infinity,
              child: OutlinedButton(
                style: OutlinedButton.styleFrom(
                  foregroundColor: TzColors.onSurfaceVariant,
                ),
                onPressed: () => Navigator.pop(ctx, false),
                child: Text(expeditorLabel('Закрыть', 'Yopish')),
              ),
            ),
          ],
        ),
      ),
    ),
  );
}
