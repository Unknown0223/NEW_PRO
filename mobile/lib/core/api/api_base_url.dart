import 'dart:io' show Platform;

import 'package:flutter/foundation.dart' show kIsWeb, kReleaseMode;
import 'package:flutter_dotenv/flutter_dotenv.dart';

import '../config/app_env_resolve.dart';

/// Emulyatorda `127.0.0.1` → `10.0.2.2`. Haqiqiy telefonda o'zgartirilmaydi.
String? _androidEmulatorHost;

void configureApiHostForAndroidEmulator(bool isEmulator) {
  _androidEmulatorHost = isEmulator ? '10.0.2.2' : null;
}

/// AVD / emulyator — GPS `isMocked` bo‘lishi normal (geo fix).
bool isAndroidEmulatorConfigured() => _androidEmulatorHost != null;

String resolveApiBaseUrl() {
  const dartDefineUrl = String.fromEnvironment('API_BASE_URL');
  var url = resolveApiBaseUrlRaw(
    dartDefineUrl: dartDefineUrl,
    dotenvUrl: dotenv.env['API_BASE_URL'],
    releaseMode: kReleaseMode,
  );

  // Production URL ni hech qachon emulyator localhost ga almashtirmaslik
  final uriCheck = Uri.tryParse(url);
  final isProdHost =
      uriCheck != null && isProtectedApiHost(uriCheck.host);

  if (!kIsWeb &&
      Platform.isAndroid &&
      _androidEmulatorHost != null &&
      !isProdHost) {
    final uri = Uri.tryParse(url);
    if (uri != null) {
      final host = uri.host.toLowerCase();
      if (host == '127.0.0.1' || host == 'localhost') {
        url = uri.replace(host: _androidEmulatorHost!).toString();
      }
    }
  }

  return url;
}
