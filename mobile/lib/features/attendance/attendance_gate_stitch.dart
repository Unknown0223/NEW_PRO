import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/auth/session.dart';
import '../expeditor/shared/tezyuk_expeditor_chrome.dart';
import '../expeditor/shared/tezyuk_stitch.dart';
import 'attendance_gate_steps.dart';
import 'attendance_stitch_scanner.dart';
import 'punch_face_result.dart';

/// Stitch `face_id_tasdiqlash` — gate (birinchi kirish) tanasi.
class AttendanceGateStitchBody extends ConsumerWidget {
  const AttendanceGateStitchBody({
    super.key,
    required this.steps,
    required this.stepIndex,
    required this.submitting,
    required this.statusText,
    required this.onPrimary,
    this.dayCode,
    this.faceResult,
    this.onContinue,
    this.onRetry,
  });

  final List<AttendanceGateStep> steps;
  final int stepIndex;
  final bool submitting;
  final String? statusText;
  final VoidCallback onPrimary;
  final int? dayCode;
  final PunchFaceResult? faceResult;
  final VoidCallback? onContinue;
  final VoidCallback? onRetry;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(sessionProvider.select((s) => s.user));
    final result = faceResult;
    final idx = steps.isEmpty ? 0 : stepIndex.clamp(0, steps.length - 1);
    final step = steps.isEmpty ? null : steps[idx];
    final isVideo = step?.kind == AttendanceGateStepKind.video;

    final AttendanceScanState scan;
    if (result != null) {
      scan = result.matched ? AttendanceScanState.ok : AttendanceScanState.fail;
    } else {
      scan = submitting ? AttendanceScanState.busy : AttendanceScanState.idle;
    }

    final String prompt;
    final String hint;
    final String pill;
    if (result != null) {
      prompt = result.titleRu;
      hint = result.detailRu;
      pill = result.matched
          ? (result.scorePercent != null
              ? expeditorLabel(
                  'Подтверждено • ${result.scorePercent!.toStringAsFixed(0)}%',
                  'Tasdiqlandi • ${result.scorePercent!.toStringAsFixed(0)}% moslik',
                )
              : expeditorLabel('Подтверждено', 'Tasdiqlandi'))
          : expeditorLabel('Не совпало', 'Mos kelmadi');
    } else {
      prompt = step?.title ??
          expeditorLabel('Нет способа отметки', 'Otmetka usuli yo\'q');
      hint = isVideo && dayCode != null
          ? expeditorLabel(
              'Произнесите код $dayCode на видео',
              'Videoda $dayCode kodini ayting',
            )
          : (step?.hint ?? '');
      pill = statusText ??
          expeditorLabel('Готово к сканированию', 'Skanerlashga tayyor');
    }

    return ListView(
      padding: const EdgeInsets.fromLTRB(
        TzSpace.page,
        TzSpace.lg,
        TzSpace.page,
        TzSpace.section,
      ),
      children: [
        Container(
          padding: const EdgeInsets.all(14),
          decoration: tzCard().copyWith(
            border: Border.all(color: TzColors.outlineVariant),
          ),
          child: Row(
            children: [
              Container(
                width: 44,
                height: 44,
                decoration: const BoxDecoration(
                  color: TzColors.secondaryContainer,
                  shape: BoxShape.circle,
                ),
                child: const Icon(
                  Icons.person,
                  size: 22,
                  color: TzColors.onSecondaryContainer,
                ),
              ),
              const SizedBox(width: TzSpace.md),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      (user?.name ?? '').trim(),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TzText.titleMd
                          .copyWith(fontFamily: TzFonts.display),
                    ),
                    Text(
                      _roleLine(user?.code),
                      style: TzText.bodySm
                          .copyWith(color: TzColors.onSurfaceVariant),
                    ),
                  ],
                ),
              ),
              Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: tzPill(TzColors.surfaceContainer),
                child: Text(
                  isVideo ? expeditorLabel('Видео', 'Video') : 'Face ID',
                  style: TzText.labelSm
                      .copyWith(color: TzColors.onSurfaceVariant),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: TzSpace.lg),
        AttendanceStitchScanner(
          state: scan,
          icon: isVideo ? Icons.videocam_outlined : null,
          topLabel: expeditorLabel('Биометрический сенсор', 'Biometrik sensor'),
          topRight: steps.isEmpty ? null : '${idx + 1}/${steps.length}',
          prompt: prompt,
          hint: hint,
          pill: pill,
        ),
        const SizedBox(height: TzSpace.lg),
        if (result == null)
          _bigButton(
            icon: isVideo ? Icons.videocam : Icons.face,
            label: submitting
                ? expeditorLabel('Подождите…', 'Kuting…')
                : _buttonLabel(step),
            onPressed: submitting || step == null ? null : onPrimary,
          )
        else if (result.matched)
          _bigButton(
            icon: Icons.check_circle,
            label: expeditorLabel(
              'Подтверждено • Открыть приложение',
              'Tasdiqlandi • Ilovani ochish',
            ),
            onPressed: onContinue,
            color: TzColors.success,
          )
        else
          _bigButton(
            icon: Icons.refresh,
            label: expeditorLabel('Повторить Face ID', 'Face ID qayta urinish'),
            onPressed: onRetry,
          ),
      ],
    );
  }

  static String _roleLine(String? code) {
    final role = expeditorLabel('Экспедитор', 'Ekspeditor');
    final c = (code ?? '').trim();
    return c.isEmpty ? role : '$role • ID #$c';
  }

  static String _buttonLabel(AttendanceGateStep? step) {
    switch (step?.kind) {
      case AttendanceGateStepKind.workplace:
        return expeditorLabel('Снять рабочее место', 'Ish joyini suratga olish');
      case AttendanceGateStepKind.video:
        return expeditorLabel('Записать видео', 'Video yozish');
      case AttendanceGateStepKind.submit:
        return expeditorLabel('Отметить ПРИХОД', 'Kelishni tasdiqlash');
      case AttendanceGateStepKind.liveness:
      case null:
        return expeditorLabel('Подтвердить Face ID', 'Face ID bilan tasdiqlash');
    }
  }

  static Widget _bigButton({
    required IconData icon,
    required String label,
    required VoidCallback? onPressed,
    Color color = TzColors.primary,
  }) {
    return FilledButton.icon(
      onPressed: onPressed,
      style: FilledButton.styleFrom(
        backgroundColor: color,
        foregroundColor: TzColors.onPrimary,
        disabledBackgroundColor: TzColors.surfaceHigh,
        minimumSize: const Size.fromHeight(56),
        textStyle: TzText.labelLg,
        elevation: 2,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(TzRadius.lg),
        ),
      ),
      icon: Icon(icon, size: 24),
      label: Text(label),
    );
  }
}

