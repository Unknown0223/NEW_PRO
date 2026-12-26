import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';

import '../../core/auth/app_lock.dart';
import '../expeditor/shared/tezyuk_expeditor_chrome.dart';

/// Orqa → old kamera ketma-ket surat (image_picker).
/// preferredCameraDevice yo‘q — emulyator kulrang previewdan qochamiz.
class DualCaptureResult {
  const DualCaptureResult({required this.backBase64, required this.frontBase64});
  final String backBase64;
  final String frontBase64;
}

class DualCapture {
  DualCapture._();

  static Future<DualCaptureResult?> run(
    BuildContext context,
    WidgetRef ref, {
    String? livenessSelfieBase64,
  }) async {
    return withAppLockSuppressed(ref, () async {
      final picker = ImagePicker();

      final okBack = await showDialog<bool>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: Text(expeditorLabel('1/2 · Задняя камера', '1/2 · Orqa kamera')),
          content: Text(
            expeditorLabel(
              'Сфотографируйте рабочее место / объект (задняя камера).',
              'Ish joyi / obyektni suratga oling (orqa kamera).',
            ),
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx, false), child: Text(expeditorLabel('Отмена', 'Bekor qilish'))),
            FilledButton(onPressed: () => Navigator.pop(ctx, true), child: Text(expeditorLabel('Снять', 'Suratga olish'))),
          ],
        ),
      );
      if (okBack != true || !context.mounted) return null;

      final back = await picker.pickImage(
        source: ImageSource.camera,
        maxWidth: 1280,
        imageQuality: 78,
      );
      if (back == null || !context.mounted) return null;
      final backB64 = base64Encode(await back.readAsBytes());

      String frontB64;
      if (livenessSelfieBase64 != null && livenessSelfieBase64.isNotEmpty) {
        frontB64 = livenessSelfieBase64;
      } else {
        if (!context.mounted) return null;
        final okFront = await showDialog<bool>(
          context: context,
          builder: (ctx) => AlertDialog(
            title: Text(expeditorLabel('2/2 · Фронтальная камера', '2/2 · Old kamera')),
            content: Text(
              expeditorLabel(
                'Сделайте селфи (в кадре должно быть одно лицо).',
                'Selfi oling (kadrda bitta yuz bo\'lishi kerak).',
              ),
            ),
            actions: [
              TextButton(onPressed: () => Navigator.pop(ctx, false), child: Text(expeditorLabel('Отмена', 'Bekor qilish'))),
              FilledButton(onPressed: () => Navigator.pop(ctx, true), child: Text(expeditorLabel('Снять', 'Suratga olish'))),
            ],
          ),
        );
        if (okFront != true || !context.mounted) return null;
        final front = await picker.pickImage(
          source: ImageSource.camera,
          maxWidth: 960,
          imageQuality: 78,
        );
        if (front == null) return null;
        frontB64 = base64Encode(await front.readAsBytes());
      }

      return DualCaptureResult(backBase64: backB64, frontBase64: frontB64);
    });
  }
}
