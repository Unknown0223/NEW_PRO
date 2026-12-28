import 'package:flutter_test/flutter_test.dart';
import 'package:salesdoc_mobile/core/config/app_env_resolve.dart';

void main() {
  group('resolveEnvFileName', () {
    test('honors APP_ENV=local in release', () {
      expect(
        resolveEnvFileName(appEnvDefine: 'local', releaseMode: true),
        '.env.local',
      );
    });

    test('defaults release to production when define empty', () {
      expect(
        resolveEnvFileName(appEnvDefine: '', releaseMode: true),
        '.env.production',
      );
    });
  });

  group('resolveApiBaseUrlRaw', () {
    test('dart-define wins over dotenv', () {
      expect(
        resolveApiBaseUrlRaw(
          dartDefineUrl: 'http://127.0.0.1:18080',
          dotenvUrl: 'https://api.salesarena.sale',
          releaseMode: true,
        ),
        'http://127.0.0.1:18080',
      );
    });

    test('dotenv used when define empty', () {
      expect(
        resolveApiBaseUrlRaw(
          dartDefineUrl: '',
          dotenvUrl: 'http://127.0.0.1:18080',
          releaseMode: true,
        ),
        'http://127.0.0.1:18080',
      );
    });
  });

  group('isProtectedApiHost', () {
    test('blocks remapping prod hosts', () {
      expect(isProtectedApiHost('api.salesarena.sale'), isTrue);
      expect(isProtectedApiHost('127.0.0.1'), isFalse);
    });
  });
}
