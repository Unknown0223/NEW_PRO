import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter/services.dart';
import 'package:path_provider/path_provider.dart';
import 'package:permission_handler/permission_handler.dart';

import 'app_update_flow.dart';
import 'app_update_info.dart';

/// Android: serverdan APK yuklab o‘rnatish.
/// Kalit mos → ustiga yangilash (kesh/PIN saqlanadi).
/// Kalit mos emas → Downloads + o‘chirish + qayta o‘rnatish.
class AppUpdateInstaller {
  AppUpdateInstaller._();

  static const _channel = MethodChannel('uz.salesdoc/app_update');
  static final Dio _downloadDio = Dio(BaseOptions(
    connectTimeout: const Duration(seconds: 30),
    receiveTimeout: const Duration(minutes: 10),
    followRedirects: true,
    validateStatus: (s) => s != null && s >= 200 && s < 400,
  ),);

  static bool canInstallInApp(AppUpdateInfo info) {
    if (!Platform.isAndroid) return false;
    final url = info.effectiveApkUrl;
    return url != null && url.isNotEmpty;
  }

  static Future<bool> canInstallPackages() async {
    if (!Platform.isAndroid) return false;
    try {
      final v = await _channel.invokeMethod<bool>('canInstallPackages');
      return v == true;
    } catch (_) {
      return false;
    }
  }

  static Future<bool> openInstallPermissionSettings() async {
    if (!Platform.isAndroid) return false;
    try {
      await _channel.invokeMethod<void>('openInstallPermissionSettings');
      return true;
    } catch (_) {
      return openAppSettings();
    }
  }

  /// Oxirgi muvaffaqiyatli yuklangan APK — resume da qayta o‘rnatish uchun.
  static String? lastDownloadedApkPath;
  static String? lastDownloadedForVersion;

  static Future<String> _apkTargetPath() async {
    final dir = await getApplicationSupportDirectory();
    return '${dir.path}/salesdoc-update.apk';
  }

  static Future<File> _apkVersionMarker() async {
    final path = await _apkTargetPath();
    return File('$path.ver');
  }

  static Future<void> _writeCachedVersion(String version) async {
    lastDownloadedForVersion = version;
    try {
      await (await _apkVersionMarker()).writeAsString(version.trim(), flush: true);
    } catch (_) {}
  }

  static Future<String?> readCachedApkVersion() async {
    final remembered = lastDownloadedForVersion?.trim();
    if (remembered != null && remembered.isNotEmpty) return remembered;
    try {
      final marker = await _apkVersionMarker();
      if (!await marker.exists()) return null;
      final v = (await marker.readAsString()).trim();
      if (v.isEmpty) return null;
      lastDownloadedForVersion = v;
      return v;
    } catch (_) {
      return null;
    }
  }

  /// Diskdagi APK (xotira yo‘li yo‘qolgan bo‘lsa ham).
  static Future<String?> resolveDownloadedApkPath() async {
    final remembered = lastDownloadedApkPath;
    if (remembered != null && await File(remembered).exists()) {
      return remembered;
    }
    final path = await _apkTargetPath();
    if (await File(path).exists()) {
      lastDownloadedApkPath = path;
      return path;
    }
    return null;
  }

  static Future<String?> downloadApk(
    String url, {
    void Function(double progress)? onProgress,
    String? forVersion,
  }) async {
    if (!Platform.isAndroid) return null;
    // Temp emas — files dir: FileProvider + resume retry uchun barqaror.
    final file = File(await _apkTargetPath());
    if (await file.exists()) {
      try {
        await file.delete();
      } catch (_) {}
    }
    try {
      final marker = await _apkVersionMarker();
      if (await marker.exists()) await marker.delete();
    } catch (_) {}
    lastDownloadedForVersion = null;

    final resp = await _downloadDio.download(
      url,
      file.path,
      onReceiveProgress: (received, total) {
        if (total <= 0) return;
        onProgress?.call(received / total);
      },
    );

    final code = resp.statusCode ?? 0;
    if (code < 200 || code >= 400) return null;
    if (!await file.exists() || await file.length() < 1024 * 100) return null;

    final raf = await file.open();
    try {
      final magic = await raf.read(4);
      if (magic.length < 4 ||
          magic[0] != 0x50 ||
          magic[1] != 0x4B ||
          magic[2] != 0x03 ||
          magic[3] != 0x04) {
        try {
          await file.delete();
        } catch (_) {}
        return null;
      }
    } finally {
      await raf.close();
    }

    lastDownloadedApkPath = file.path;
    final ver = (forVersion ?? '').trim();
    if (ver.isNotEmpty) {
      await _writeCachedVersion(ver);
    }
    return file.path;
  }

  static Future<bool> installApk(String filePath) async {
    if (!Platform.isAndroid) return false;
    try {
      final ok = await _channel.invokeMethod<bool>('installApk', {'path': filePath});
      return ok == true;
    } on PlatformException catch (e) {
      if (e.code == 'SIGNATURE_MISMATCH') {
        final details = e.details;
        String? apkPath = filePath;
        if (details is Map) {
          final p = details['apkPath'];
          if (p is String && p.isNotEmpty) apkPath = p;
        }
        throw AppUpdateSignatureException(
          e.message ??
              'Yangilash imkonsiz: telefoningizdagi ilova boshqa kalit bilan o‘rnatilgan.',
          apkPath: apkPath,
        );
      }
      rethrow;
    } catch (e) {
      if (e is AppUpdateSignatureException) rethrow;
      return false;
    }
  }

  /// Faqat kalit mos kelmasa — APK public Downloads da qoladi.
  static Future<Map<String, String?>> exportApkToDownloads(String filePath) async {
    if (!Platform.isAndroid) {
      throw StateError('Android only');
    }
    final raw = await _channel.invokeMethod<dynamic>(
      'exportApkToDownloads',
      {'path': filePath},
    );
    if (raw is! Map) {
      throw StateError('exportApkToDownloads failed');
    }
    return {
      'uri': raw['uri']?.toString(),
      'displayName': raw['displayName']?.toString(),
      'path': raw['path']?.toString(),
    };
  }

  static Future<bool> requestUninstall() async {
    if (!Platform.isAndroid) return false;
    try {
      final ok = await _channel.invokeMethod<bool>('requestUninstall');
      return ok == true;
    } catch (_) {
      return false;
    }
  }

  static Future<bool> openDownloads() async {
    if (!Platform.isAndroid) return false;
    try {
      final ok = await _channel.invokeMethod<bool>('openDownloads');
      return ok == true;
    } catch (_) {
      return false;
    }
  }

  static Future<bool> installExportedApk({String? uri, String? path}) async {
    if (!Platform.isAndroid) return false;
    try {
      final ok = await _channel.invokeMethod<bool>('installExportedApk', {
        if (uri != null) 'uri': uri,
        if (path != null) 'path': path,
      });
      return ok == true;
    } catch (_) {
      return false;
    }
  }

  /// Kalit mos → ustiga o‘rnatish. Mos emas → [AppUpdateSignatureException].
  /// Diskda APK bo‘lsa qayta yuklamaydi.
  static Future<bool> downloadAndInstall(
    AppUpdateInfo info, {
    void Function(double progress)? onProgress,
    String? currentVersion,
  }) async {
    final url = info.effectiveApkUrl;
    if (url == null || url.isEmpty) return false;

    if (!await canInstallPackages()) {
      await openInstallPermissionSettings();
      throw const AppUpdatePermissionException();
    }

    final latest = info.latestVersion;
    final cached = await resolveDownloadedApkPath();
    final cachedVer = await readCachedApkVersion();
    final current = (currentVersion ?? '').trim().isEmpty
        ? '0.0.0'
        : currentVersion!.trim();
    final reuse = cached != null &&
        shouldReuseCachedApkForInstall(
          apkFileExists: true,
          cachedForVersion: cachedVer,
          currentVersion: current,
          latestVersion: latest,
        );

    String? path;
    if (reuse) {
      onProgress?.call(1);
      path = cached;
    } else {
      path = await downloadApk(
        url,
        onProgress: onProgress,
        forVersion: latest,
      );
    }
    if (path == null) return false;
    return installApk(path);
  }

  /// PackageInstaller ishlamasa — Downloads ga ko‘chirib o‘rnatish oynasini ochadi.
  static Future<Map<String, String?>> installViaDownloadsFallback(String apkPath) async {
    final exported = await exportApkToDownloads(apkPath);
    final ok = await installExportedApk(
      uri: exported['uri'],
      path: exported['path'],
    );
    return {
      ...exported,
      'opened': ok ? '1' : '0',
    };
  }
}

/// Noma’lum manbalardan o‘rnatish ruxsati yo‘q.
class AppUpdatePermissionException implements Exception {
  const AppUpdatePermissionException();

  @override
  String toString() =>
      'Noma’lum manbalardan o‘rnatish ruxsati yo‘q. Sozlamada yoqing, keyin qayting.';
}

/// O‘rnatilgan APK va server APK imzolari mos kelmasa.
class AppUpdateSignatureException implements Exception {
  final String message;
  final String? apkPath;

  AppUpdateSignatureException(this.message, {this.apkPath});

  @override
  String toString() => message;
}
