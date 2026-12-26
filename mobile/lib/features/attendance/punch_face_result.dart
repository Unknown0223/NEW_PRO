import '../expeditor/shared/tezyuk_expeditor_chrome.dart';

/// Punch javobidan Face ID natijasi (unit-test).
class PunchFaceResult {
  const PunchFaceResult({
    required this.matched,
    required this.titleRu,
    required this.detailRu,
    this.scorePercent,
  });

  final bool matched;
  final String titleRu;
  final String detailRu;
  final double? scorePercent;

  /// Gate: qabul qilingan PRIHOD — markaziy galochka.
  static PunchFaceResult get acceptedIn => PunchFaceResult(
        matched: true,
        titleRu: _inAcceptedTitle(),
        detailRu: expeditorLabel(
          'Отметка в табеле. Открываем приложение…',
          'Otmetka tabelda. Ilova ochilmoqda…',
        ),
      );
}

String _inAcceptedTitle() => expeditorLabel('ПРИХОД принят', 'KELISH qabul qilindi');

String _savedOnServer() =>
    expeditorLabel('Отметка сохранена на сервере.', 'Otmetka serverda saqlandi.');

String _faceMatchedTitle() =>
    expeditorLabel('Лицо совпало с аккаунтом', 'Yuz akkauntga mos keldi');

String _faceMismatchTitle() =>
    expeditorLabel('Лицо не совпало с аккаунтом', 'Yuz akkauntga mos kelmadi');

String _matchInTabel(double pct) => expeditorLabel(
      'Совпадение ${pct.toStringAsFixed(0)}% · ПРИХОД в табеле',
      'Moslik ${pct.toStringAsFixed(0)}% · KELISH tabelda',
    );

String _matchRejected(double pct) => expeditorLabel(
      'Совпадение ${pct.toStringAsFixed(0)}% — в табель не принято',
      'Moslik ${pct.toStringAsFixed(0)}% — tabelga qabul qilinmadi',
    );

/// Bugungi punchlar ichida haqiqiy IN bormi (gate allaqachon yopilishi mumkin).
bool attendanceHasValidIn(List<Map<String, dynamic>> punches) {
  for (final p in punches) {
    final valid = p['is_valid'] != false;
    if (!valid) continue;
    final dir = (p['direction'] ?? p['dir'] ?? '').toString().toUpperCase();
    final role = (p['role_in_day'] ?? '').toString().toLowerCase();
    if (dir == 'IN' || role == 'in') return true;
  }
  return false;
}

/// Backend multi-punch: birinchi valid = IN, keyingilar = OUT (cheksiz).
String attendanceNextPunchDirection(List<Map<String, dynamic>> punches) {
  return attendanceHasValidIn(punches) ? 'OUT' : 'IN';
}

/// Bir juft IN+OUT smenani «yopmaydi» — keyingi otmetka mumkin.
bool attendancePunchBlocksFurther(List<Map<String, dynamic>> _) => false;

/// Ro‘yxat yorlig‘i: in → IN, qolganlari → OUT.
String attendancePunchListDirection(Map<String, dynamic> punch) {
  final dir = (punch['direction'] ?? punch['dir'] ?? '').toString().toUpperCase();
  final role = (punch['role_in_day'] ?? '').toString().toLowerCase();
  if (dir == 'IN' || role == 'in') return 'IN';
  return 'OUT';
}

/// Sof: server punch / anti_fraud → odam o‘qiydigan natija.
PunchFaceResult parsePunchFaceResult(Map<String, dynamic>? response) {
  if (response == null || response.isEmpty) {
    return PunchFaceResult(
      matched: true,
      titleRu: _inAcceptedTitle(),
      detailRu: _savedOnServer(),
    );
  }

  // API ko‘pincha `{ data: { anti_fraud, punch } }` qaytaradi.
  final root = response['data'] is Map
      ? Map<String, dynamic>.from(response['data'] as Map)
      : response;

  final anti = root['anti_fraud'];
  if (anti is Map && anti['ok'] == false) {
    final code = anti['failedCode']?.toString() ?? '';
    final detail = anti['failedMessage']?.toString() ?? '';
    final pct = _percentFromDetail(detail);
    final faceFail = code == 'FACE_MISMATCH' || detail.toLowerCase().contains('yuz') || detail.toLowerCase().contains('лиц');
    return PunchFaceResult(
      matched: false,
      titleRu: faceFail
          ? _faceMismatchTitle()
          : expeditorLabel('Отметка отклонена', 'Otmetka rad etildi'),
      detailRu: pct != null
          ? _matchRejected(pct)
          : (detail.isNotEmpty
              ? detail
              : expeditorLabel('Сервер отклонил ПРИХОД', 'Server KELISHni rad etdi')),
      scorePercent: pct,
    );
  }

  final layers = anti is Map && anti['layers'] is List ? anti['layers'] as List : const [];
  for (final raw in layers) {
    if (raw is! Map) continue;
    if (raw['code']?.toString() != 'FACE_MISMATCH') continue;
    final passed = raw['passed'] == true;
    final detail = raw['detail']?.toString() ?? '';
    final pct = _percentFromDetail(detail);
    if (passed) {
      return PunchFaceResult(
        matched: true,
        titleRu: _faceMatchedTitle(),
        detailRu: pct != null
            ? _matchInTabel(pct)
            : expeditorLabel(
                'Эталон Face ID подтверждён · ПРИХОД в табеле',
                'Face ID etaloni tasdiqlandi · KELISH tabelda',
              ),
        scorePercent: pct,
      );
    }
    return PunchFaceResult(
      matched: false,
      titleRu: _faceMismatchTitle(),
      detailRu: pct != null
          ? expeditorLabel(
              'Совпадение ${(pct).toStringAsFixed(0)}% — чужое лицо, в табель не принято',
              'Moslik ${(pct).toStringAsFixed(0)}% — begona yuz, tabelga qabul qilinmadi',
            )
          : (detail.isNotEmpty
              ? detail
              : expeditorLabel(
                  'Селфи не совпало с эталоном аккаунта',
                  'Selfi akkaunt etaloniga mos kelmadi',
                )),
      scorePercent: pct,
    );
  }

  final punch = root['punch'];
  final score = punch is Map ? (punch['face_score'] as num?)?.toDouble() : null;
  if (score != null) {
    final pct = (score * 100).clamp(0, 100).toDouble();
    final ok = score >= 0.45;
    return PunchFaceResult(
      matched: ok,
      titleRu: ok ? _faceMatchedTitle() : _faceMismatchTitle(),
      detailRu: ok ? _matchInTabel(pct) : _matchRejected(pct),
      scorePercent: pct,
    );
  }

  // anti_fraud.ok == true yoki qatlam yo‘q — server qabul qilgan.
  if (anti is Map && anti['ok'] == true) {
    return PunchFaceResult(
      matched: true,
      titleRu: _inAcceptedTitle(),
      detailRu: expeditorLabel(
        'Отметка в табеле. Face ID подтверждён на сервере.',
        'Otmetka tabelda. Face ID serverda tasdiqlandi.',
      ),
    );
  }

  return PunchFaceResult(
    matched: true,
    titleRu: _inAcceptedTitle(),
    detailRu: _savedOnServer(),
  );
}

/// Sof: xato matnidan Face mismatch ekanini aniqlash.
bool isFaceMismatchError(Object error) {
  final s = error.toString().toLowerCase();
  return s.contains('face_mismatch') ||
      s.contains('facemismatch') ||
      s.contains('yuz mos') ||
      s.contains('лицо не совп') ||
      s.contains('mos kelmadi') ||
      s.contains('не совпало');
}

PunchFaceResult faceMismatchFromError(Object error) {
  final detail = error.toString().replaceFirst('Exception: ', '');
  final pct = _percentFromDetail(detail);
  return PunchFaceResult(
    matched: false,
    titleRu: _faceMismatchTitle(),
    detailRu: pct != null
        ? expeditorLabel(
            'Совпадение ${pct.toStringAsFixed(0)}% — отметьтесь своим лицом',
            'Moslik ${pct.toStringAsFixed(0)}% — o\'z yuzingiz bilan otmetka qiling',
          )
        : (detail.isNotEmpty
            ? detail
            : expeditorLabel(
                'Селфи не совпало с эталоном на сервере',
                'Selfi serverdagi etalonga mos kelmadi',
              )),
    scorePercent: pct,
  );
}

double? _percentFromDetail(String detail) {
  final m = RegExp(r'(\d+(?:[.,]\d+)?)\s*%').firstMatch(detail);
  if (m == null) return null;
  return double.tryParse(m.group(1)!.replaceAll(',', '.'));
}
