import 'package:flutter_test/flutter_test.dart';
import 'package:salesdoc_mobile/core/update/app_update_flow.dart';

void main() {
  group('shouldReuseCachedApkForInstall', () {
    test('reuses when apk matches latest and still behind', () {
      expect(
        shouldReuseCachedApkForInstall(
          apkFileExists: true,
          cachedForVersion: '3.2.13',
          currentVersion: '3.2.9',
          latestVersion: '3.2.13',
        ),
        isTrue,
      );
    });

    test('does not reuse stale cache for older downloaded version', () {
      expect(
        shouldReuseCachedApkForInstall(
          apkFileExists: true,
          cachedForVersion: '3.2.12',
          currentVersion: '3.2.9',
          latestVersion: '3.2.13',
        ),
        isFalse,
      );
    });

    test('does not reuse when already on latest or no file', () {
      expect(
        shouldReuseCachedApkForInstall(
          apkFileExists: true,
          cachedForVersion: '3.2.13',
          currentVersion: '3.2.13',
          latestVersion: '3.2.13',
        ),
        isFalse,
      );
      expect(
        shouldReuseCachedApkForInstall(
          apkFileExists: false,
          cachedForVersion: '3.2.13',
          currentVersion: '3.2.9',
          latestVersion: '3.2.13',
        ),
        isFalse,
      );
    });
  });

  group('shouldEscalateToDownloadsFallback', () {
    test('escalates after auto-retry still on old version', () {
      expect(
        shouldEscalateToDownloadsFallback(
          waitingInstall: true,
          alreadyAutoRetried: true,
          currentVersion: '3.2.12',
          latestVersion: '3.2.13',
          apkFileExists: true,
        ),
        isTrue,
      );
    });

    test('does not escalate before auto-retry', () {
      expect(
        shouldEscalateToDownloadsFallback(
          waitingInstall: true,
          alreadyAutoRetried: false,
          currentVersion: '3.2.12',
          latestVersion: '3.2.13',
          apkFileExists: true,
        ),
        isFalse,
      );
    });
  });

  group('shouldResumeUpdateAfterPermission', () {
    test('resumes when permission granted and still outdated', () {
      expect(
        shouldResumeUpdateAfterPermission(
          wasBlockedByPermission: true,
          canInstallPackagesNow: true,
          currentVersion: '3.2.9',
          latestVersion: '3.2.13',
        ),
        isTrue,
      );
    });

    test('does not resume without prior block or still denied', () {
      expect(
        shouldResumeUpdateAfterPermission(
          wasBlockedByPermission: false,
          canInstallPackagesNow: true,
          currentVersion: '3.2.9',
          latestVersion: '3.2.13',
        ),
        isFalse,
      );
      expect(
        shouldResumeUpdateAfterPermission(
          wasBlockedByPermission: true,
          canInstallPackagesNow: false,
          currentVersion: '3.2.9',
          latestVersion: '3.2.13',
        ),
        isFalse,
      );
    });
  });
}
