/// O‘rnatish oynasidan qaytgach: hali eski versiya bo‘lsa APK ni qayta ochish.
bool shouldRetryApkInstallAfterResume({
  required bool waitingInstall,
  required String currentVersion,
  required String? latestVersion,
  required bool apkFileExists,
}) {
  if (!waitingInstall || !apkFileExists) return false;
  final latest = (latestVersion ?? '').trim();
  if (latest.isEmpty) return false;
  return compareAppSemver(currentVersion.trim(), latest) < 0;
}

int compareAppSemver(String a, String b) {
  List<int> parts(String v) {
    final core =
        v.replaceFirst(RegExp(r'^v', caseSensitive: false), '').split(RegExp(r'[+-]')).first;
    return core.split('.').map((x) => int.tryParse(x) ?? 0).toList();
  }

  final pa = parts(a);
  final pb = parts(b);
  final len = [pa.length, pb.length, 3].reduce((x, y) => x > y ? x : y);
  for (var i = 0; i < len; i++) {
    final da = i < pa.length ? pa[i] : 0;
    final db = i < pb.length ? pb[i] : 0;
    if (da > db) return 1;
    if (da < db) return -1;
  }
  return 0;
}
