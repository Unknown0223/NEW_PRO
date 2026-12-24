import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:permission_handler/permission_handler.dart';

import '../../../core/api/expeditor_api.dart';
import '../../../core/auth/app_lock.dart';
import '../../../core/auth/biometric_transaction_confirm.dart';
import '../../../core/auth/session.dart';
import '../../../core/camera/photo_service.dart'
    show PhotoCaptureException, photoServiceProvider;
import '../config/expeditor_config_enforcement.dart';
import '../expeditor_providers.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';

/// Face ID (+ ixtiyoriy foto) bilan otgruzka nakladnoyini tasdiqlash.
Future<void> confirmExpeditorShipmentDocument({
  required WidgetRef ref,
  required BuildContext context,
  required String docId,
  required ExpeditorConfigPolicy policy,
  required void Function(bool busy) setBusy,
}) async {
  final ok = await BiometricTransactionConfirm.confirm(
    ref,
    context: context,
    required: policy.fingerprintRequired,
    reason: expeditorLabel('Подтвердите отгрузку', 'Yuklashni tasdiqlang'),
  );
  if (!ok) return;
  final biometricConfirmed = policy.fingerprintRequired;
  final slug = ref.read(sessionProvider).tenantSlug ?? '';
  if (slug.isEmpty) return;
  setBusy(true);
  try {
    String? photoKey;
    if (policy.photoRequiredForShipmentConfirm) {
      final cam = await Permission.camera.request();
      if (!cam.isGranted) {
        if (context.mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text(
                expeditorLabel(
                  'Нужен доступ к камере (фотоотчёт)',
                  'Kamera ruxsati kerak (foto otchot)',
                ),
              ),
              backgroundColor: TzColors.error,
            ),
          );
        }
        return;
      }
      final photo = await withAppLockSuppressed(
        ref,
        () => ref.read(photoServiceProvider).takePhoto(),
      );
      if (photo == null) return;
      final bytes = await File(photo.filePath).readAsBytes();
      photoKey = await ref.read(expeditorApiProvider).uploadShipmentConfirmPhoto(
            slug,
            docId,
            imageBase64: base64Encode(bytes),
          );
      if (photoKey.isEmpty) {
        throw StateError(expeditorLabel('Фото не загрузилось', 'Foto yuklanmadi'));
      }
    }
    await ref.read(expeditorApiProvider).confirmShipmentDocument(
          slug,
          docId,
          biometricConfirmed: biometricConfirmed,
          photoKey: photoKey,
        );
    ref.invalidate(expeditorShipmentDetailProvider(docId));
    ref.invalidate(expeditorShipmentDocsProvider('shipping'));
    ref.invalidate(expeditorDashboardProvider);
    if (context.mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            biometricConfirmed
                ? expeditorLabel(
                    'Накладная #$docId подтверждена с Face ID',
                    'Yukxat #$docId Face ID bilan tasdiqlandi',
                  )
                : expeditorLabel(
                    'Накладная #$docId подтверждена',
                    'Yukxat #$docId tasdiqlandi',
                  ),
          ),
        ),
      );
    }
  } on PhotoCaptureException catch (e) {
    if (context.mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.message), backgroundColor: TzColors.error),
      );
    }
  } catch (e) {
    if (context.mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('$e'), backgroundColor: TzColors.error),
      );
    }
  } finally {
    setBusy(false);
  }
}
