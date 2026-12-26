import '../expeditor/shared/tezyuk_expeditor_chrome.dart';

enum AttendanceGateStepKind { liveness, workplace, video, submit }

/// Birinchi kirish (gate) — bitta oqim, akkaunt shartiga qarab.
class AttendanceGateStep {
  const AttendanceGateStep({
    required this.kind,
    required this.title,
    required this.hint,
    this.direction,
  });

  final AttendanceGateStepKind kind;
  final String title;
  final String hint;
  final String? direction;
}

/// Sof: gate qadamlari — bir vaqtda faqat bitta usul (photo > video > kiosk).
List<AttendanceGateStep> buildAttendanceGateSteps({
  required bool photoEnabled,
  required bool videoEnabled,
  required bool kioskAllowed,
  required int livenessDirections,
  required bool requireDualCamera,
  List<String>? livenessSequence,
  bool videoCodeRequired = false,
  int? dayCode,
}) {
  if (photoEnabled) {
    final n = livenessSequence?.length ?? (livenessDirections == 8 ? 8 : 4);
    final steps = <AttendanceGateStep>[
      AttendanceGateStep(
        kind: AttendanceGateStepKind.liveness,
        title: expeditorLabel('Face ID · проверка лица', 'Face ID · yuz tekshiruvi'),
        hint: expeditorLabel(
          'Следуйте стрелкам ($n). Селфи сверят с эталоном ЭТОГО аккаунта — чужое лицо в табель не попадёт',
          'Strelkalarga amal qiling ($n). Selfi AYNAN SHU akkaunt etaloni bilan solishtiriladi — begona yuz tabelga tushmaydi',
        ),
      ),
    ];
    if (requireDualCamera) {
      steps.add(
        AttendanceGateStep(
          kind: AttendanceGateStepKind.workplace,
          title: expeditorLabel('Рабочее место', 'Ish joyi'),
          hint: expeditorLabel(
            'Задняя камера: стол, стол или объект на рабочем месте',
            'Orqa kamera: stol yoki ish joyidagi obyekt',
          ),
        ),
      );
    }
    steps.add(
      AttendanceGateStep(
        kind: AttendanceGateStepKind.submit,
        title: expeditorLabel('ПРИХОД + Face ID', 'KELISH + Face ID'),
        hint: expeditorLabel(
          'Только при совпадении с эталоном аккаунта отметка попадёт в табель',
          'Faqat akkaunt etaloniga mos kelsa otmetka tabelga tushadi',
        ),
      ),
    );
    return steps;
  }

  if (videoEnabled) {
    final codeHint = videoCodeRequired && dayCode != null
        ? expeditorLabel(
            'Произнесите код $dayCode на фронт-видео, затем снимите рабочее место (задняя камера)',
            'Old videoda $dayCode kodini ayting, so\'ng ish joyini suratga oling (orqa kamera)',
          )
        : expeditorLabel(
            'Фронт-видео с лицом, затем задняя камера рабочего места',
            'Yuz bilan old video, so\'ng ish joyi uchun orqa kamera',
          );
    return [
      AttendanceGateStep(
        kind: AttendanceGateStepKind.video,
        title: expeditorLabel('Видео + код', 'Video + kod'),
        hint: codeHint,
      ),
      AttendanceGateStep(
        kind: AttendanceGateStepKind.submit,
        title: expeditorLabel('ПРИХОД', 'KELISH'),
        hint: expeditorLabel(
          'Сервер проверит код и примет отметку в табель',
          'Server kodni tekshiradi va otmetkani tabelga qabul qiladi',
        ),
      ),
    ];
  }

  if (kioskAllowed) {
    return [
      AttendanceGateStep(
        kind: AttendanceGateStepKind.submit,
        title: expeditorLabel('Вход', 'Kirish'),
        hint: expeditorLabel(
          'Киоск доступен после входа в приложение',
          'Kiosk ilovaga kirgandan so\'ng ochiladi',
        ),
      ),
    ];
  }

  return const [];
}
