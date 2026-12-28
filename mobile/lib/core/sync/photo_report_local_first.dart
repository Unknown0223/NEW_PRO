import 'dart:async';

import 'package:flutter/foundation.dart';

import '../api/mobile_api.dart';
import '../config/mobile_config.dart';
import 'photo_report_queue.dart';

/// Avval lokal navbat; flush fonda. UI POST ni kutmaydi.
Future<ClientPhotoReport?> savePhotoReportLocalFirst({
  required Future<ClientPhotoReport?> Function() enqueue,
  required void Function() startFlush,
}) async {
  final queued = await enqueue();
  if (queued == null) return null;
  startFlush();
  return queued;
}

void startPhotoReportFlushInBackground({
  required MobileApi api,
  required String slug,
  PhotoConfig? photoConfig,
  VoidCallback? onDone,
}) {
  unawaited(() async {
    try {
      await PhotoReportQueue.flush(
        api: api,
        slug: slug,
        photoConfig: photoConfig,
      );
    } finally {
      onDone?.call();
    }
  }());
}
