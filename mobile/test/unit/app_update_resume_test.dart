import 'package:flutter_test/flutter_test.dart';
import 'package:salesdoc_mobile/core/update/app_update_resume.dart';

void main() {
  group('shouldRetryApkInstallAfterResume', () {
    test('retries when waiting, apk exists, still on old version', () {
      expect(
        shouldRetryApkInstallAfterResume(
          waitingInstall: true,
          currentVersion: '3.2.9',
          latestVersion: '3.2.11',
          apkFileExists: true,
        ),
        isTrue,
      );
    });

    test('does not retry after successful upgrade', () {
      expect(
        shouldRetryApkInstallAfterResume(
          waitingInstall: true,
          currentVersion: '3.2.11',
          latestVersion: '3.2.11',
          apkFileExists: true,
        ),
        isFalse,
      );
    });

    test('does not retry without waiting flag or apk file', () {
      expect(
        shouldRetryApkInstallAfterResume(
          waitingInstall: false,
          currentVersion: '3.2.9',
          latestVersion: '3.2.11',
          apkFileExists: true,
        ),
        isFalse,
      );
      expect(
        shouldRetryApkInstallAfterResume(
          waitingInstall: true,
          currentVersion: '3.2.9',
          latestVersion: '3.2.11',
          apkFileExists: false,
        ),
        isFalse,
      );
    });
  });
}
