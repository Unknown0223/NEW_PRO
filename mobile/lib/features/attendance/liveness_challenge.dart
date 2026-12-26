import 'dart:math';

import 'package:flutter/material.dart';

import '../expeditor/shared/tezyuk_expeditor_chrome.dart';

/// Bosh burish yo‘nalishi (xodim nuqtai nazaridan). HR Hub bilan bir xil API nomlari.
enum HeadDirection {
  left('left', 'ВЛЕВО', 'CHAPGA', Icons.west_rounded),
  right('right', 'ВПРАВО', 'O\'NGGA', Icons.east_rounded),
  up('up', 'ВВЕРХ', 'YUQORIGA', Icons.north_rounded),
  down('down', 'ВНИЗ', 'PASTGA', Icons.south_rounded),
  upLeft('up_left', 'ВВЕРХ-ВЛЕВО', 'YUQORI-CHAPGA', Icons.north_west_rounded),
  upRight('up_right', 'ВВЕРХ-ВПРАВО', 'YUQORI-O\'NGGA', Icons.north_east_rounded),
  downLeft('down_left', 'ВНИЗ-ВЛЕВО', 'PAST-CHAPGA', Icons.south_west_rounded),
  downRight('down_right', 'ВНИЗ-ВПРАВО', 'PAST-O\'NGGA', Icons.south_east_rounded);

  const HeadDirection(this.apiName, this.labelRu, this.labelUz, this.icon);
  final String apiName;
  final String labelRu;
  final String labelUz;
  final IconData icon;

  static const cardinal = [left, right, up, down];

  bool get isDiagonal => !cardinal.contains(this);
  bool get isUp => this == up || this == upLeft || this == upRight;

  String get label => expeditorLabel(labelRu, labelUz);

  String get promptRu =>
      expeditorLabel('Поверните голову $labelRu', 'Boshingizni $labelUz buring');

  /// Ekran strelkasi: old kamera oynada chap — chapda (HR Hub).
  Offset get screenVector {
    const k = 0.7071;
    return switch (this) {
      left => const Offset(-1, 0),
      right => const Offset(1, 0),
      up => const Offset(0, -1),
      down => const Offset(0, 1),
      upLeft => const Offset(-k, -k),
      upRight => const Offset(k, -k),
      downLeft => const Offset(-k, k),
      downRight => const Offset(k, k),
    };
  }

  static HeadDirection? tryParse(String raw) {
    final normalized = raw.trim().toLowerCase().replaceAll('-', '_');
    for (final d in values) {
      if (d.apiName == normalized) return d;
    }
    return null;
  }
}

/// ML Kit: [yaw] > 0 — chapga, [pitch] > 0 — yuqoriga (HR Hub).
class HeadPose {
  const HeadPose(this.yaw, this.pitch);
  final double yaw;
  final double pitch;

  bool get centered => yaw.abs() < 12 && pitch.abs() < 12;
  bool get roughlyCentered => yaw.abs() < 15 && pitch.abs() < 22;

  HeadPose relativeTo(HeadPose base) => HeadPose(yaw - base.yaw, pitch - base.pitch);

  static const _pitchGain = 1.4;
  static const _diagonalMinMagnitude = 17.0;
  static const _diagonalMinComponent = 7.0;
  static const _diagonalToleranceDeg = 30.0;

  (double, double) _diagonalComponents(HeadDirection d) {
    final x = d == HeadDirection.upLeft || d == HeadDirection.downLeft ? yaw : -yaw;
    final y = d.isUp ? pitch * _pitchGain : -pitch * _pitchGain;
    return (x, y);
  }

  bool matches(HeadDirection d) {
    switch (d) {
      case HeadDirection.left:
        return yaw > 22 && pitch.abs() < 15;
      case HeadDirection.right:
        return yaw < -22 && pitch.abs() < 15;
      case HeadDirection.up:
        return pitch > 15 && yaw.abs() < 15;
      case HeadDirection.down:
        return pitch < -12 && yaw.abs() < 15;
      case HeadDirection.upLeft:
      case HeadDirection.upRight:
      case HeadDirection.downLeft:
      case HeadDirection.downRight:
        final (x, y) = _diagonalComponents(d);
        if (x < _diagonalMinComponent || y < _diagonalMinComponent) return false;
        if (sqrt(x * x + y * y) < _diagonalMinMagnitude) return false;
        final angle = atan2(y, x) * 180 / pi;
        return (angle - 45).abs() <= _diagonalToleranceDeg;
    }
  }

  double progressToward(HeadDirection d) {
    final double p;
    switch (d) {
      case HeadDirection.left:
        p = yaw / 22;
      case HeadDirection.right:
        p = -yaw / 22;
      case HeadDirection.up:
        p = pitch / 15;
      case HeadDirection.down:
        p = -pitch / 12;
      case HeadDirection.upLeft:
      case HeadDirection.upRight:
      case HeadDirection.downLeft:
      case HeadDirection.downRight:
        final (x, y) = _diagonalComponents(d);
        p = min(
          (x + y) / sqrt2 / _diagonalMinMagnitude,
          min(x, y) / _diagonalMinComponent,
        );
    }
    return p.clamp(0.0, 1.0);
  }
}

enum LivenessPhase { center, turn, back, finalCenter, done, failed }

/// Random challenge: markaz → burish → markaz → … → final selfie (HR Hub).
class LivenessChallenge {
  LivenessChallenge(this.steps, {DateTime? now}) {
    _phaseStartedAt = now ?? DateTime.now();
  }

  factory LivenessChallenge.random({int directions = 4, Random? rng, DateTime? now}) {
    final r = rng ?? Random.secure();
    final count = 3 + r.nextInt(2);
    final pool = [...(directions == 4 ? HeadDirection.cardinal : HeadDirection.values)]
      ..shuffle(r);
    return LivenessChallenge(pool.take(count).toList(), now: now);
  }

  factory LivenessChallenge.fromApiNames(List<String> names, {DateTime? now}) {
    final steps = <HeadDirection>[];
    for (final n in names) {
      final d = HeadDirection.tryParse(n);
      if (d != null) steps.add(d);
    }
    if (steps.isEmpty) return LivenessChallenge.random(now: now);
    return LivenessChallenge(steps, now: now);
  }

  static const _turnHoldFrames = 3;
  static const _centerHoldFrames = 3;
  static const _finalHoldFrames = 4;
  static const stepTimeout = Duration(seconds: 10);

  final List<HeadDirection> steps;
  LivenessPhase phase = LivenessPhase.center;
  int index = 0;
  int _hold = 0;
  int? _trackingId;
  DateTime? _phaseStartedAt;
  HeadPose _neutral = const HeadPose(0, 0);
  double _neutralYawSum = 0;
  double _neutralPitchSum = 0;
  String? failReason;
  HeadPose? _lastPose;

  HeadDirection? get current => index < steps.length ? steps[index] : null;
  HeadPose? get relativePose => phase == LivenessPhase.center ? null : _lastPose;

  double get turnProgress {
    final d = current;
    final p = _lastPose;
    if (phase != LivenessPhase.turn || d == null || p == null) return 0;
    return p.progressToward(d);
  }

  DateTime? get phaseStartedAt => _phaseStartedAt;
  List<String> get apiSteps => steps.map((s) => s.apiName).toList();

  /// Faqat AVD: ML Kit yuzni ko‘rmasa — serverga to‘liq 4 yo‘nalish yuboriladi.
  void forceCompleteForEmulator() {
    steps
      ..clear()
      ..addAll(HeadDirection.cardinal);
    phase = LivenessPhase.done;
    index = steps.length;
    failReason = null;
  }

  void feed(HeadPose? pose, {required int faces, int? trackingId, DateTime? now}) {
    final t = now ?? DateTime.now();
    if (phase == LivenessPhase.done || phase == LivenessPhase.failed) return;
    _phaseStartedAt ??= t;

    if ((phase == LivenessPhase.turn || phase == LivenessPhase.back) &&
        t.difference(_phaseStartedAt!) > stepTimeout) {
      _fail(
        expeditorLabel(
          'Время вышло — выполните движение быстрее',
          'Vaqt tugadi — harakatni tezroq bajaring',
        ),
      );
      return;
    }
    if (faces != 1 || pose == null) {
      _hold = 0;
      _lastPose = null;
      return;
    }
    if (trackingId != null) {
      if (_trackingId != null && _trackingId != trackingId && phase != LivenessPhase.center) {
        _fail(expeditorLabel('Лицо в кадре сменилось', 'Kadrdagi yuz almashdi'));
        return;
      }
      _trackingId = trackingId;
    }

    if (phase == LivenessPhase.center) {
      _learnNeutral(pose, t);
      return;
    }
    pose = pose.relativeTo(_neutral);
    _lastPose = pose;

    switch (phase) {
      case LivenessPhase.center:
        break;
      case LivenessPhase.turn:
        _advanceWhen(pose.matches(current!), _turnHoldFrames, LivenessPhase.back, t);
      case LivenessPhase.back:
        if (pose.centered) {
          _hold++;
          if (_hold >= _centerHoldFrames) {
            index++;
            _enter(index >= steps.length ? LivenessPhase.finalCenter : LivenessPhase.turn, t);
          }
        } else {
          _hold = 0;
        }
      case LivenessPhase.finalCenter:
        _advanceWhen(pose.centered, _finalHoldFrames, LivenessPhase.done, t);
      case LivenessPhase.done:
      case LivenessPhase.failed:
        break;
    }
  }

  void _learnNeutral(HeadPose pose, DateTime t) {
    if (!pose.roughlyCentered) {
      _hold = 0;
      _neutralYawSum = 0;
      _neutralPitchSum = 0;
      return;
    }
    _hold++;
    _neutralYawSum += pose.yaw;
    _neutralPitchSum += pose.pitch;
    if (_hold >= _centerHoldFrames) {
      _neutral = HeadPose(_neutralYawSum / _hold, _neutralPitchSum / _hold);
      _enter(LivenessPhase.turn, t);
    }
  }

  void _advanceWhen(bool ok, int frames, LivenessPhase next, DateTime t) {
    if (!ok) {
      if (_hold > 0) _hold--;
      return;
    }
    _hold++;
    if (_hold >= frames) _enter(next, t);
  }

  void _enter(LivenessPhase next, DateTime t) {
    phase = next;
    _hold = 0;
    _phaseStartedAt = t;
  }

  void _fail(String reason) {
    phase = LivenessPhase.failed;
    failReason = reason;
  }
}
