import 'app_update_resume.dart';

export 'app_update_resume.dart' show shouldRetryApkInstallAfterResume, compareAppSemver;

/// Qayta «Обновить»: diskdagi APK aynan [latestVersion] uchun yuklangan bo‘lsagina.
bool shouldReuseCachedApkForInstall({
  required bool apkFileExists,
  required String? cachedForVersion,
  required String currentVersion,
  required String? latestVersion,
}) {
  if (!apkFileExists) return false;
  final latest = (latestVersion ?? '').trim();
  final cached = (cachedForVersion ?? '').trim();
  if (latest.isEmpty || cached.isEmpty) return false;
  if (cached != latest) return false;
  return compareAppSemver(currentVersion.trim(), latest) < 0;
}

/// PackageInstaller oynasi chiqmasa — Downloads + ACTION_VIEW zaxira.
bool shouldEscalateToDownloadsFallback({
  required bool waitingInstall,
  required bool alreadyAutoRetried,
  required String currentVersion,
  required String? latestVersion,
  required bool apkFileExists,
}) {
  if (!waitingInstall || !alreadyAutoRetried || !apkFileExists) return false;
  final latest = (latestVersion ?? '').trim();
  if (latest.isEmpty) return false;
  return compareAppSemver(currentVersion.trim(), latest) < 0;
}

/// Sozlamadan (noma’lum manba) qaytgach yangilashni davom ettirish.
bool shouldResumeUpdateAfterPermission({
  required bool wasBlockedByPermission,
  required bool canInstallPackagesNow,
  required String currentVersion,
  required String? latestVersion,
}) {
  if (!wasBlockedByPermission || !canInstallPackagesNow) return false;
  final latest = (latestVersion ?? '').trim();
  if (latest.isEmpty) return false;
  return compareAppSemver(currentVersion.trim(), latest) < 0;
}
