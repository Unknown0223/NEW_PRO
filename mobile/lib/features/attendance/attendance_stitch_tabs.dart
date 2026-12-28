import 'package:flutter/material.dart';

import '../expeditor/shared/tezyuk_expeditor_chrome.dart';
import '../expeditor/shared/tezyuk_stitch.dart';
import 'attendance_hub_chrome.dart';
import 'attendance_models.dart';
import 'attendance_month_tabel.dart';
import 'attendance_stitch.dart';
import 'punch_face_result.dart';

/// Stitch `tabel_va_otmetka` — Face ID rejimi (hero + kunlik otmetka + tabel).
class AttendanceStitchPhotoTab extends StatelessWidget {
  const AttendanceStitchPhotoTab({
    super.key,
    required this.state,
    required this.submitting,
    required this.onPunch,
  });

  final MobileAttendanceState state;
  final bool submitting;
  final ValueChanged<String> onPunch;

  @override
  Widget build(BuildContext context) {
    final punches = state.todayPunches;
    final next = (state.nextDirection == 'IN' || state.nextDirection == 'OUT')
        ? state.nextDirection!
        : attendanceNextPunchDirection(punches);
    final canPunch = !attendancePunchBlocksFurther(punches) && !submitting;
    final nextIsOut = next == 'OUT';

    return ListView(
      padding: const EdgeInsets.fromLTRB(
        TzSpace.page,
        TzSpace.lg,
        TzSpace.page,
        40,
      ),
      children: [
        AttendanceStitchHero(
          punches: punches,
          inTime: attendancePunchClockLabel(punches, direction: 'IN'),
          outTime: attendancePunchClockLabel(punches, direction: 'OUT'),
          actionLabel: nextIsOut ? expeditorLabel('Уход', 'Ketish') : null,
          onAction: canPunch ? () => onPunch('OUT') : null,
        ),
        const SizedBox(height: TzSpace.lg),
        AttendanceStitchDailyCard(
          modeLabel: 'Face ID',
          child: AttendanceStitchFacePanel(
            ready: state.faceEnrolled,
            buttonLabel: submitting
                ? expeditorLabel('Проверка…', 'Tekshirilmoqda…')
                : nextIsOut
                    ? expeditorLabel(
                        'Отметить УХОД по Face ID',
                        'Face ID bilan KETISH otmetkasi',
                      )
                    : expeditorLabel(
                        'Отметить ПРИХОД по Face ID',
                        'Face ID bilan KELISH otmetkasi',
                      ),
            onPressed: canPunch ? () => onPunch(next) : null,
          ),
        ),
        ..._tail(punches),
      ],
    );
  }
}

/// Stitch — Video + 3-xonali kod rejimi.
class AttendanceStitchVideoTab extends StatelessWidget {
  const AttendanceStitchVideoTab({
    super.key,
    required this.state,
    required this.submitting,
    required this.videoReady,
    required this.codeController,
    required this.onRecord,
    required this.onSubmit,
  });

  final MobileAttendanceState state;
  final bool submitting;
  final bool videoReady;
  final TextEditingController codeController;
  final VoidCallback onRecord;
  final VoidCallback onSubmit;

  @override
  Widget build(BuildContext context) {
    final punches = state.todayPunches;
    return ListView(
      padding: const EdgeInsets.fromLTRB(
        TzSpace.page,
        TzSpace.lg,
        TzSpace.page,
        40,
      ),
      children: [
        AttendanceStitchHero(
          punches: punches,
          inTime: attendancePunchClockLabel(punches, direction: 'IN'),
          outTime: attendancePunchClockLabel(punches, direction: 'OUT'),
        ),
        const SizedBox(height: TzSpace.lg),
        AttendanceStitchDailyCard(
          modeLabel: expeditorLabel('Видео + код', 'Video + kod'),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              AttendanceStitchCodeBox(dayCode: state.dayCode),
              const SizedBox(height: TzSpace.xs),
              Text(
                expeditorLabel(
                  'Длительность: ${state.videoMinSec}–${state.videoMaxSec} сек',
                  'Davomiylik: ${state.videoMinSec}–${state.videoMaxSec} s',
                ),
                style: TzText.bodySm.copyWith(color: TzColors.onSurfaceVariant),
              ),
              const SizedBox(height: TzSpace.sm),
              FilledButton.icon(
                onPressed: submitting ? null : onRecord,
                style: tzAttendancePrimaryButton(),
                icon: const Icon(Icons.videocam, size: 20),
                label: Text(
                  videoReady
                      ? expeditorLabel(
                          'Видео готово — перезаписать',
                          'Video tayyor — qayta yozish',
                        )
                      : expeditorLabel(
                          'Начать запись Видео + Код',
                          'Video + kod yozishni boshlash',
                        ),
                ),
              ),
              if (videoReady) ...[
                const SizedBox(height: TzSpace.md),
                TextField(
                  controller: codeController,
                  keyboardType: TextInputType.number,
                  style: TzText.monoMd,
                  decoration: InputDecoration(
                    labelText: expeditorLabel(
                      'Подтвердите 3-значный код',
                      '3-xonali kodni tasdiqlang',
                    ),
                  ),
                ),
                const SizedBox(height: TzSpace.sm),
                FilledButton.icon(
                  onPressed: submitting ? null : onSubmit,
                  style: tzAttendancePrimaryButton(),
                  icon: const Icon(Icons.send, size: 20),
                  label: Text(
                    punches.isEmpty
                        ? expeditorLabel(
                            'Отправить видео · ПРИХОД',
                            'Video yuborish · KELISH',
                          )
                        : expeditorLabel(
                            'Отправить видео · УХОД',
                            'Video yuborish · KETISH',
                          ),
                  ),
                ),
              ],
            ],
          ),
        ),
        ..._tail(punches),
      ],
    );
  }
}

List<Widget> _tail(List<Map<String, dynamic>> punches) => [
      if (punches.isNotEmpty) ...[
        const SizedBox(height: TzSpace.lg),
        AttendanceTodayPunchesList(punches: punches),
      ],
      const SizedBox(height: TzSpace.lg),
      const AttendanceMonthTabelCard(),
    ];
