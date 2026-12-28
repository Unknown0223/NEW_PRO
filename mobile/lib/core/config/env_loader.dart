import 'package:flutter/foundation.dart';
import 'package:flutter_dotenv/flutter_dotenv.dart';

import 'app_env_resolve.dart';

/// Debug → `.env.local`, release → `.env.production`.
/// Dart-define: `--dart-define=APP_ENV=local|production`
Future<void> loadAppEnv() async {
  const appEnv = String.fromEnvironment('APP_ENV');
  final file = resolveEnvFileName(
    appEnvDefine: appEnv,
    releaseMode: kReleaseMode,
  );
  try {
    await dotenv.load(fileName: file);
    debugPrint(
      '[SalesDoc] muhit: $file (APP_ENV=${appEnv.isEmpty ? "<empty>" : appEnv}) '
      '→ ${dotenv.env['API_BASE_URL']}',
    );
    return;
  } catch (_) {}

  try {
    await dotenv.load(fileName: '.env');
    debugPrint('[SalesDoc] muhit: .env (zaxira) → ${dotenv.env['API_BASE_URL']}');
  } catch (e) {
    debugPrint('[SalesDoc] env yuklanmadi: $e');
  }
}
