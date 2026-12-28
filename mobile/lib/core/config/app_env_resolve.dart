/// APP_ENV dart-define → qaysi .env fayl yuklanadi.
String resolveEnvFileName({
  required String appEnvDefine,
  required bool releaseMode,
}) {
  final v = appEnvDefine.trim().toLowerCase();
  if (v == 'production' || v == 'prod') return '.env.production';
  if (v == 'local' || v == 'dev') return '.env.local';
  return releaseMode ? '.env.production' : '.env.local';
}

/// Dart-define URL birinchi; keyin dotenv; keyin rejim bo‘yicha fallback.
String resolveApiBaseUrlRaw({
  required String dartDefineUrl,
  required String? dotenvUrl,
  required bool releaseMode,
}) {
  final fromDefine = dartDefineUrl.trim();
  if (fromDefine.isNotEmpty) return fromDefine;

  final fromDot = (dotenvUrl ?? '').trim();
  if (fromDot.isNotEmpty) return fromDot;

  return releaseMode
      ? 'https://api.salesarena.sale'
      : 'http://127.0.0.1:18080';
}

/// Production hostni emulyator localhostiga almashtirmaslik.
bool isProtectedApiHost(String host) {
  final h = host.toLowerCase();
  return h.contains('salesarena.sale') ||
      h.contains('railway.app') ||
      h.contains('hetzner');
}
