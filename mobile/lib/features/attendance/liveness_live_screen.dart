import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:camera/camera.dart';
import 'package:flutter/material.dart';
import 'package:google_mlkit_face_detection/google_mlkit_face_detection.dart';

import '../../core/api/api_base_url.dart';
import '../../core/navigation/pop_or_go_home.dart';
import '../../core/theme/app_colors.dart';
import '../expeditor/shared/tezyuk_expeditor_chrome.dart';
import '../expeditor/shared/tezyuk_stitch.dart';
import 'attendance_stitch.dart';
import 'liveness_camera_pick.dart';
import 'liveness_challenge.dart';
import 'liveness_live_overlay.dart';
import 'liveness_live_stitch.dart';
import 'liveness_live_widgets.dart';

class LivenessLiveResult {
  const LivenessLiveResult({required this.steps, required this.selfieBase64});
  final List<String> steps;
  final String selfieBase64;
}

/// HR Hub liveness: oval ramka + katta strelka + progress aniqlash.
class LivenessLiveScreen extends StatefulWidget {
  const LivenessLiveScreen({
    super.key,
    required this.directions,
    this.presetSequence,
  });

  final int directions;
  final List<String>? presetSequence;

  static Future<LivenessLiveResult?> open(
    BuildContext context, {
    required int directions,
    List<String>? presetSequence,
  }) {
    return Navigator.of(context).push<LivenessLiveResult>(
      MaterialPageRoute(
        fullscreenDialog: true,
        builder: (_) => LivenessLiveScreen(
          directions: directions,
          presetSequence: presetSequence,
        ),
      ),
    );
  }

  @override
  State<LivenessLiveScreen> createState() => _LivenessLiveScreenState();
}

class _LivenessLiveScreenState extends State<LivenessLiveScreen>
    with SingleTickerProviderStateMixin {
  CameraController? _controller;
  CameraDescription? _camera;
  final _detector = FaceDetector(
    options: FaceDetectorOptions(
      performanceMode: FaceDetectorMode.fast,
      enableTracking: true,
      minFaceSize: 0.15,
    ),
  );

  List<InputImageRotation> _rotations = const [];
  int _rotationIndex = 0;
  bool _rotationLocked = false;
  int _emptyFrames = 0;
  DateTime _lastFrameAt = DateTime.now();
  DateTime? _lastProcessedAt;
  Timer? _watchdog;
  static const _processEvery = Duration(milliseconds: 120);
  /// Emulyator old kamerada ML Kit yaw teskari keladi — strelka bilan moslash.
  bool _mirrorFrontYaw = false;

  late final AnimationController _anim = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1800),
  )..repeat();

  late LivenessChallenge _challenge;
  bool _processing = false;
  bool _capturing = false;
  int _faces = 0;
  String? _error;
  DateTime? _noFaceSince;
  DateTime? _openedAt;
  bool _showEmulatorCapture = false;
  bool _emulatorAutoFired = false;

  @override
  void initState() {
    super.initState();
    _challenge = _buildChallenge();
    _openedAt = DateTime.now();
    _start();
  }

  LivenessChallenge _buildChallenge() {
    final preset = widget.presetSequence;
    if (preset != null && preset.isNotEmpty) {
      return LivenessChallenge.fromApiNames(preset);
    }
    return LivenessChallenge.random(directions: widget.directions == 8 ? 8 : 4);
  }

  @override
  void dispose() {
    _watchdog?.cancel();
    _releaseCamera();
    _detector.close();
    _anim.dispose();
    super.dispose();
  }

  void _releaseCamera() {
    final c = _controller;
    _controller = null;
    if (c != null) {
      if (c.value.isStreamingImages) c.stopImageStream().catchError((_) {});
      c.dispose();
    }
  }

  static List<InputImageRotation> _rotationOrder(int sensor) {
    final order = <int>[sensor, (360 - sensor) % 360, 0, 90, 180, 270];
    final seen = <int>{};
    final out = <InputImageRotation>[];
    for (final deg in order) {
      if (!seen.add(deg)) continue;
      final r = InputImageRotationValue.fromRawValue(deg);
      if (r != null) out.add(r);
    }
    return out;
  }

  Future<void> _start() async {
    try {
      final cams = await availableCameras();
      final picked = selectLivenessCamera(cams);
      if (picked == null) {
        throw Exception(
          expeditorLabel(
            'Камера не найдена. На эмуляторе включите VirtualScene / Webcam в Extended controls → Camera.',
            'Kamera topilmadi. Emulyatorda Extended controls → Camera bo\'limida VirtualScene / Webcam ni yoqing.',
          ),
        );
      }
      _camera = picked;
      _rotations = _rotationOrder(_camera!.sensorOrientation);
      _rotationIndex = 0;
      _rotationLocked = false;
      _emptyFrames = 0;
      _mirrorFrontYaw = await shouldMirrorFrontYaw(picked);
      final controller = CameraController(
        _camera!,
        ResolutionPreset.medium,
        enableAudio: false,
        imageFormatGroup:
            Platform.isAndroid ? ImageFormatGroup.nv21 : ImageFormatGroup.bgra8888,
      );
      await controller.initialize();
      if (!mounted) {
        await controller.dispose();
        return;
      }
      _controller = controller;
      _lastFrameAt = DateTime.now();
      await controller.startImageStream(_onFrame);
      _watchdog?.cancel();
      _watchdog = Timer.periodic(const Duration(seconds: 2), (_) {
        final c = _controller;
        if (c == null || _capturing || !c.value.isStreamingImages) return;
        if (DateTime.now().difference(_lastFrameAt) > const Duration(seconds: 5)) {
          _restartCamera();
        }
      });
      setState(() => _error = null);
    } catch (e) {
      if (mounted) {
        setState(() {
          _error = expeditorLabel(
            'Камера недоступна. Эмулятор: Camera → VirtualScene/Webcam. Или проверьте на телефоне.\n($e)',
            'Kamera mavjud emas. Emulyator: Camera → VirtualScene/Webcam. Yoki telefonda tekshiring.\n($e)',
          );
        });
      }
    }
  }

  Future<void> _restartCamera() async {
    _watchdog?.cancel();
    _releaseCamera();
    _processing = false;
    _capturing = false;
    if (!mounted) return;
    setState(() => _error = null);
    await _start();
  }

  InputImage? _toInputImage(CameraImage image) {
    if (_camera == null || image.planes.isEmpty || _rotations.isEmpty) return null;
    final rotation = _rotations[_rotationIndex % _rotations.length];
    final format = InputImageFormatValue.fromRawValue(image.format.raw);
    if (format == null) return null;
    final plane = image.planes.first;
    return InputImage.fromBytes(
      bytes: plane.bytes,
      metadata: InputImageMetadata(
        size: Size(image.width.toDouble(), image.height.toDouble()),
        rotation: rotation,
        format: format,
        bytesPerRow: plane.bytesPerRow,
      ),
    );
  }

  void _trackRotation(Face? face, int faceCount) {
    if (_rotationLocked) return;
    if (face != null) {
      final yaw = (face.headEulerAngleY ?? 99).abs();
      final pitch = (face.headEulerAngleX ?? 99).abs();
      // Noto‘g‘ri rotation yuzni "ko‘radi" lekin Euler ni aylantiradi — faqat
      // taxminan markazga qaraganda qulflash.
      if (yaw < 28 && pitch < 32) {
        _rotationLocked = true;
      }
      return;
    }
    if (faceCount > 0) return;
    if (++_emptyFrames >= 8) {
      _rotationIndex = (_rotationIndex + 1) % _rotations.length;
      _emptyFrames = 0;
    }
  }

  Future<void> _onFrame(CameraImage image) async {
    _lastFrameAt = DateTime.now();
    if (_processing || _capturing) return;
    final now = _lastFrameAt;
    final last = _lastProcessedAt;
    if (last != null && now.difference(last) < _processEvery) return;
    _processing = true;
    _lastProcessedAt = now;
    try {
      final input = _toInputImage(image);
      if (input == null) return;
      final faces = await _detector.processImage(input).timeout(const Duration(seconds: 2));
      if (!mounted) return;
      final face = faces.length == 1 ? faces.first : null;
      _trackRotation(face, faces.length);
      final pose = face == null
          ? null
          : livenessPoseFromMlKit(
              yaw: face.headEulerAngleY ?? 0,
              pitch: face.headEulerAngleX ?? 0,
              frontCamera: _camera?.lensDirection == CameraLensDirection.front,
              mirrorFrontYaw: _mirrorFrontYaw,
            );
      _challenge.feed(
        pose,
        faces: faces.length,
        trackingId: face?.trackingId,
      );
      setState(() => _faces = faces.length);
      _maybeRevealEmulatorEscape(faces.isEmpty);
      if (_challenge.phase == LivenessPhase.done) await _captureSelfie();
    } catch (_) {
      // frame drop
    } finally {
      _processing = false;
    }
  }

  /// AVD: VirtualScene yuz bermasa yoki static yuz burilolmasa — tugma + auto-selfi.
  void _maybeRevealEmulatorEscape(bool noFace) {
    if (!isAndroidEmulatorConfigured() || _capturing || _emulatorAutoFired) return;
    if (noFace) {
      _noFaceSince ??= DateTime.now();
    } else {
      _noFaceSince = null;
    }
    final now = DateTime.now();
    final noFaceLong =
        _noFaceSince != null && now.difference(_noFaceSince!) > const Duration(seconds: 5);
    final openedLong =
        _openedAt != null && now.difference(_openedAt!) > const Duration(seconds: 12);
    final failed = _challenge.phase == LivenessPhase.failed;
    if (!_showEmulatorCapture && (noFaceLong || openedLong || failed)) {
      setState(() => _showEmulatorCapture = true);
    }
    // Yuz yo‘q — 8s dan keyin avtomatik selfi (log spamda qotib qolmasin).
    if (noFaceLong &&
        _noFaceSince != null &&
        now.difference(_noFaceSince!) > const Duration(seconds: 8)) {
      _emulatorAutoFired = true;
      unawaited(_emulatorManualSelfie());
    }
  }

  /// AVD: ML Kit VirtualScene/webcam ni ko‘rmasa — selfi + to‘liq liveness qadamlari.
  Future<void> _emulatorManualSelfie() async {
    if (!isAndroidEmulatorConfigured() || _capturing) return;
    _challenge.forceCompleteForEmulator();
    await _captureSelfie();
  }

  Future<void> _captureSelfie() async {
    final c = _controller;
    if (c == null || _capturing) return;
    _capturing = true;
    setState(() {});
    try {
      if (c.value.isStreamingImages) await c.stopImageStream();
      final file = await c.takePicture();
      final bytes = await File(file.path).readAsBytes();
      if (!mounted) return;
      Navigator.pop(
        context,
        LivenessLiveResult(
          steps: _challenge.apiSteps,
          selfieBase64: base64Encode(bytes),
        ),
      );
    } catch (e) {
      _capturing = false;
      if (mounted) {
        setState(() => _error = expeditorLabel('Селфи не снято: $e', 'Selfi olinmadi: $e'));
      }
    }
  }

  void _restartChallenge() {
    setState(() {
      _challenge = _buildChallenge();
      _error = null;
    });
  }

  (String, String, IconData) _instruction() {
    if (_faces == 0) {
      return (
        expeditorLabel('Поместите лицо в рамку', 'Yuzingizni ramkaga joylang'),
        expeditorLabel('Держите телефон на уровне лица', 'Telefonni yuz darajasida ushlang'),
        Icons.face_rounded,
      );
    }
    if (_faces > 1) {
      return (
        expeditorLabel('В кадре только вы', 'Kadrda faqat siz'),
        expeditorLabel('Другие люди должны выйти из кадра', 'Boshqa odamlar kadrdan chiqishi kerak'),
        Icons.group_off_rounded,
      );
    }
    switch (_challenge.phase) {
      case LivenessPhase.center:
        return (
          expeditorLabel('Смотрите прямо в камеру', 'Kameraga to\'g\'ri qarang'),
          expeditorLabel('Проверка начинается', 'Tekshiruv boshlanmoqda'),
          Icons.center_focus_strong_rounded,
        );
      case LivenessPhase.turn:
        final d = _challenge.current!;
        final hint = !d.isDiagonal
            ? expeditorLabel(
                'Медленно поверните голову по стрелке',
                'Boshingizni strelka bo\'yicha sekin buring',
              )
            : d.isUp
                ? expeditorLabel(
                    'Поверните в сторону и чуть поднимите подбородок',
                    'Yon tomonga buring va iyagingizni biroz ko\'taring',
                  )
                : expeditorLabel(
                    'Поверните в сторону и чуть опустите подбородок',
                    'Yon tomonga buring va iyagingizni biroz tushiring',
                  );
        return (d.promptRu, hint, d.icon);
      case LivenessPhase.back:
        return (
          expeditorLabel('Снова смотрите прямо', 'Yana to\'g\'ri qarang'),
          expeditorLabel('Верните голову в центр', 'Boshingizni markazga qaytaring'),
          Icons.center_focus_strong_rounded,
        );
      case LivenessPhase.finalCenter:
        return (
          expeditorLabel('Смотрите прямо', 'To\'g\'ri qarang'),
          expeditorLabel('Фото сделается автоматически', 'Surat avtomatik olinadi'),
          Icons.photo_camera_front_rounded,
        );
      case LivenessPhase.done:
        return (
          expeditorLabel('Подтверждено', 'Tasdiqlandi'),
          expeditorLabel('Сохраняем фото…', 'Surat saqlanmoqda…'),
          Icons.verified_rounded,
        );
      case LivenessPhase.failed:
        return (
          _challenge.failReason ?? expeditorLabel('Проверка не пройдена', 'Tekshiruvdan o\'tilmadi'),
          expeditorLabel('Нажмите «Начать снова»', '«Qaytadan boshlash» tugmasini bosing'),
          Icons.error_outline_rounded,
        );
    }
  }

  double? _timeLeft() {
    if (_challenge.phase != LivenessPhase.turn && _challenge.phase != LivenessPhase.back) {
      return null;
    }
    final started = _challenge.phaseStartedAt;
    if (started == null) return 1;
    final used = DateTime.now().difference(started).inMilliseconds /
        LivenessChallenge.stepTimeout.inMilliseconds;
    return (1 - used).clamp(0.0, 1.0);
  }

  @override
  Widget build(BuildContext context) {
    final c = _controller;
    final phase = _challenge.phase;
    final failed = phase == LivenessPhase.failed;
    final passed = phase == LivenessPhase.done;
    final (title, hint, icon) = _instruction();
    final tone = failed
        ? AppColors.error
        : _faces == 1
            ? AppColors.primary
            : AppColors.warning;
    final turning = phase == LivenessPhase.turn && _faces == 1 ? _challenge.current : null;
    final done = passed ? _challenge.steps.length : _challenge.index.clamp(0, _challenge.steps.length);

    if (attendanceStitch(context)) {
      final ready = _error == null && c != null && c.value.isInitialized;
      return LivenessStitchScaffold(
        done: done,
        total: _challenge.steps.length,
        rail: ready ? LivenessStepRail(challenge: _challenge, pulse: _anim) : null,
        body: _error != null
            ? LivenessErrorPane(text: _error!, onRetry: _restartCamera)
            : !ready
                ? const Center(
                    child: CircularProgressIndicator(color: TzColors.primaryContainer),
                  )
                : ClipRRect(
                    borderRadius: BorderRadius.circular(TzRadius.lg),
                    child: LivenessPreviewStage(
                      controller: c,
                      anim: _anim,
                      tone: tone,
                      faces: _faces,
                      failed: failed,
                      passed: passed,
                      capturing: _capturing,
                      turning: turning,
                      turnProgress: _challenge.turnProgress,
                    ),
                  ),
        instruction: ready
            ? LivenessInstructionCard(
                title: title,
                hint: hint,
                icon: icon,
                color: tone,
                timeLeft: _timeLeft(),
              )
            : null,
        actions: [
          if (ready && failed)
            tzLivenessAction(
              icon: Icons.refresh_rounded,
              label: expeditorLabel('Начать снова', 'Qaytadan boshlash'),
              onPressed: _restartChallenge,
            ),
          if (ready && _showEmulatorCapture && !passed)
            tzLivenessAction(
              icon: Icons.photo_camera_front_rounded,
              label: failed
                  ? expeditorLabel('AVD: селфи без поворотов', 'AVD: burilishsiz selfi')
                  : expeditorLabel('AVD: снять селфи (камера есть)', 'AVD: selfi olish (kamera bor)'),
              onPressed: _capturing ? null : _emulatorManualSelfie,
              outlined: true,
            ),
        ],
      );
    }

    return Scaffold(
      backgroundColor: const Color(0xFF101218),
      appBar: AppBar(
        leading: appBarBackLeading(context),
        backgroundColor: Colors.transparent,
        foregroundColor: Colors.white,
        elevation: 0,
        title: Text(
          expeditorLabel(
            'Живость $done/${_challenge.steps.length}',
            'Jonlilik $done/${_challenge.steps.length}',
          ),
        ),
      ),
      body: Padding(
        padding: const EdgeInsets.fromLTRB(16, 0, 16, 20),
        child: _error != null
            ? LivenessErrorPane(text: _error!, onRetry: _restartCamera)
            : c == null || !c.value.isInitialized
                ? const Center(child: CircularProgressIndicator(color: AppColors.primary))
                : Column(
                    children: [
                      LivenessStepRail(challenge: _challenge, pulse: _anim),
                      const SizedBox(height: 12),
                      Expanded(
                        child: LivenessPreviewStage(
                          controller: c,
                          anim: _anim,
                          tone: tone,
                          faces: _faces,
                          failed: failed,
                          passed: passed,
                          capturing: _capturing,
                          turning: turning,
                          turnProgress: _challenge.turnProgress,
                        ),
                      ),
                      const SizedBox(height: 12),
                      LivenessInstructionCard(
                        title: title,
                        hint: hint,
                        icon: icon,
                        color: tone,
                        timeLeft: _timeLeft(),
                      ),
                      if (failed) ...[
                        const SizedBox(height: 10),
                        SizedBox(
                          width: double.infinity,
                          height: 50,
                          child: FilledButton.icon(
                            onPressed: _restartChallenge,
                            icon: const Icon(Icons.refresh_rounded),
                            label: Text(
                              expeditorLabel('Начать снова', 'Qaytadan boshlash'),
                              style: const TextStyle(fontWeight: FontWeight.w800),
                            ),
                          ),
                        ),
                      ],
                      if (_showEmulatorCapture && !passed) ...[
                        const SizedBox(height: 10),
                        SizedBox(
                          width: double.infinity,
                          height: 48,
                          child: OutlinedButton.icon(
                            onPressed: _capturing ? null : _emulatorManualSelfie,
                            style: OutlinedButton.styleFrom(
                              foregroundColor: Colors.white,
                              side: const BorderSide(color: Colors.white54),
                            ),
                            icon: const Icon(Icons.photo_camera_front_rounded),
                            label: Text(
                              failed
                                  ? expeditorLabel('AVD: селфи без поворотов', 'AVD: burilishsiz selfi')
                                  : expeditorLabel(
                                      'AVD: снять селфи (камера есть)',
                                      'AVD: selfi olish (kamera bor)',
                                    ),
                              style: const TextStyle(fontWeight: FontWeight.w700),
                            ),
                          ),
                        ),
                      ],
                    ],
                  ),
      ),
    );
  }
}
