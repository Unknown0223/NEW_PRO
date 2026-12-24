import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/time/server_clock.dart';
import '../agent/tabel/tabel_provider.dart';
import '../expeditor/shared/tezyuk_expeditor_chrome.dart';
import '../expeditor/shared/tezyuk_stitch.dart';
import 'attendance_worked_time.pure.dart';

/// Stitch ko'rinishi faqat ekspeditor (TezYuk) mavzusida yoqiladi —
/// agent / supervisor mavzusining `primary` rangi boshqa.
bool attendanceStitch(BuildContext context) =>
    Theme.of(context).colorScheme.primary == TzColors.primary;

ButtonStyle tzAttendancePrimaryButton({double minHeight = 48}) {
  return FilledButton.styleFrom(
    backgroundColor: TzColors.primary,
    foregroundColor: TzColors.onPrimary,
    disabledBackgroundColor: TzColors.surfaceHigh,
    disabledForegroundColor: TzColors.onSurfaceVariant,
    minimumSize: Size.fromHeight(minHeight),
    textStyle: TzText.labelLg,
    shape: RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(TzRadius.md),
    ),
  );
}

/// «Bugungi ish vaqti» — yashil hero, jonli taymer, Keldi / Ketdi / Shu oy.
class AttendanceStitchHero extends ConsumerStatefulWidget {
  const AttendanceStitchHero({
    super.key,
    required this.punches,
    required this.inTime,
    required this.outTime,
    this.actionLabel,
    this.onAction,
  });

  final List<Map<String, dynamic>> punches;
  final String inTime;
  final String outTime;
  final String? actionLabel;
  final VoidCallback? onAction;

  @override
  ConsumerState<AttendanceStitchHero> createState() =>
      _AttendanceStitchHeroState();
}

class _AttendanceStitchHeroState extends ConsumerState<AttendanceStitchHero> {
  Timer? _ticker;

  @override
  void initState() {
    super.initState();
    _ticker = Timer.periodic(const Duration(seconds: 1), (_) {
      if (mounted && widget.outTime == '—') setState(() {});
    });
  }

  @override
  void dispose() {
    _ticker?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final now = ServerClock.instance.bestEffortNowUtc().toLocal();
    final worked = attendanceWorkedDuration(widget.punches, now);
    final month = ref.watch(tabelDataProvider).valueOrNull;
    final monthDays = month == null
        ? '—'
        : '${_fmtDays(month.totals.workedDays)} ${expeditorLabel('дн', 'kun')}';
    final onPrimary80 = TzColors.onPrimary.withValues(alpha: 0.8);

    return Container(
      padding: const EdgeInsets.all(TzSpace.lg),
      decoration: BoxDecoration(
        color: TzColors.primary,
        borderRadius: BorderRadius.circular(TzRadius.lg),
        boxShadow: const [
          BoxShadow(
            color: Color(0x14000000),
            blurRadius: 2,
            offset: Offset(0, 1),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      expeditorLabel('Сегодня в работе', 'Bugungi ish vaqti'),
                      style: TzText.labelMd.copyWith(color: onPrimary80),
                    ),
                    Text(
                      attendanceDurationClock(worked),
                      style: TzText.displayLg.copyWith(
                        color: TzColors.onPrimary,
                        fontFeatures: const [FontFeature.tabularFigures()],
                      ),
                    ),
                  ],
                ),
              ),
              if (widget.actionLabel != null) ...[
                const SizedBox(width: TzSpace.sm),
                FilledButton(
                  onPressed: widget.onAction,
                  style: FilledButton.styleFrom(
                    backgroundColor: TzColors.errorContainer,
                    foregroundColor: TzColors.onErrorContainer,
                    disabledBackgroundColor:
                        TzColors.errorContainer.withValues(alpha: 0.6),
                    minimumSize: const Size(0, 44),
                    padding: const EdgeInsets.symmetric(horizontal: 16),
                    textStyle: TzText.labelLg,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(TzRadius.md),
                    ),
                  ),
                  child: Text(widget.actionLabel!),
                ),
              ],
            ],
          ),
          const SizedBox(height: TzSpace.md),
          Container(
            height: 1,
            color: TzColors.onPrimary.withValues(alpha: 0.2),
          ),
          const SizedBox(height: TzSpace.md),
          Row(
            children: [
              _stat(widget.inTime, expeditorLabel('Приход', 'Kelish')),
              _stat(widget.outTime, expeditorLabel('Уход', 'Ketish')),
              _stat(monthDays, expeditorLabel('Этот месяц', 'Shu oy')),
            ],
          ),
        ],
      ),
    );
  }

  Widget _stat(String value, String label) {
    return Expanded(
      child: Column(
        children: [
          Text(
            value,
            style: TzText.monoMd.copyWith(color: TzColors.onPrimary),
          ),
          Text(
            label,
            style: TzText.labelSm.copyWith(
              color: TzColors.onPrimary.withValues(alpha: 0.8),
            ),
          ),
        ],
      ),
    );
  }

  static String _fmtDays(double v) =>
      v == v.roundToDouble() ? v.toInt().toString() : v.toStringAsFixed(1);
}

/// «Kunlik otmetka» kartasi — sarlavha + konfiguratsiya usuli nishoni.
class AttendanceStitchDailyCard extends StatelessWidget {
  const AttendanceStitchDailyCard({
    super.key,
    required this.modeLabel,
    required this.child,
  });

  final String modeLabel;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(TzSpace.lg),
      decoration: tzCard().copyWith(
        border: Border.all(color: TzColors.outlineVariant),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      expeditorLabel('Дневная отметка', 'Kunlik otmetka'),
                      style: TzText.titleMd,
                    ),
                    Text(
                      expeditorLabel(
                        'Способ из конфигурации',
                        'Konfiguratsiyada belgilangan usul',
                      ),
                      style: TzText.bodySm.copyWith(
                        color: TzColors.onSurfaceVariant,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: TzSpace.sm),
              Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: tzPill(TzColors.primaryContainer),
                child: Text(
                  modeLabel,
                  style: TzText.labelSm.copyWith(
                    color: TzColors.onPrimaryContainer,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: TzSpace.md),
          child,
        ],
      ),
    );
  }
}

/// Face ID + GPS panel: holat qatori va bitta asosiy tugma.
class AttendanceStitchFacePanel extends StatelessWidget {
  const AttendanceStitchFacePanel({
    super.key,
    required this.ready,
    required this.buttonLabel,
    required this.onPressed,
  });

  final bool ready;
  final String buttonLabel;
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Container(
          padding: const EdgeInsets.all(TzSpace.md),
          decoration: BoxDecoration(
            color: TzColors.surfaceLow,
            borderRadius: BorderRadius.circular(TzRadius.md),
          ),
          child: Row(
            children: [
              const Icon(Icons.face, size: 22, color: TzColors.primary),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      expeditorLabel(
                        'Проверка Face ID + GPS',
                        'Face ID + GPS tekshiruvi',
                      ),
                      style: TzText.labelLg,
                    ),
                    Text(
                      expeditorLabel(
                        'Быстрое подтверждение по лицу и геолокации',
                        'Yuz va joylashuv orqali tezkor tasdiqlash',
                      ),
                      style: TzText.bodySm.copyWith(
                        color: TzColors.onSurfaceVariant,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: TzSpace.sm),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                decoration: tzPill(
                  ready ? TzColors.successContainer : TzColors.warningContainer,
                ),
                child: Text(
                  ready
                      ? expeditorLabel('Готово', 'Tayyor')
                      : expeditorLabel('Нет эталона', 'Etalon yo\'q'),
                  style: TzText.labelSm.copyWith(
                    color: ready
                        ? TzColors.onSuccessContainer
                        : TzColors.onWarningContainer,
                  ),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: TzSpace.sm),
        FilledButton.icon(
          onPressed: onPressed,
          style: tzAttendancePrimaryButton(),
          icon: const Icon(Icons.face, size: 20),
          label: Text(buttonLabel),
        ),
      ],
    );
  }
}

/// Video rejimi: «Bugungi 3-xonali kod» bloki.
class AttendanceStitchCodeBox extends StatelessWidget {
  const AttendanceStitchCodeBox({super.key, required this.dayCode});

  final int? dayCode;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: TzColors.secondaryContainer,
        borderRadius: BorderRadius.circular(TzRadius.md),
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  expeditorLabel(
                    'Дневной 3-значный код',
                    'Bugungi 3-xonali kod',
                  ),
                  style: TzText.labelMd.copyWith(
                    color: TzColors.onSecondaryContainer,
                  ),
                ),
                Text(
                  expeditorLabel(
                    'Произнесите вслух на видео',
                    'Videoda baland ovozda ayting',
                  ),
                  style: TzText.bodySm.copyWith(
                    color: TzColors.onSecondaryContainer,
                  ),
                ),
              ],
            ),
          ),
          Text(
            '${dayCode ?? '---'}',
            style: TzText.headlineLg.copyWith(
              fontFamily: TzFonts.mono,
              color: TzColors.secondary,
              fontFeatures: const [FontFeature.tabularFigures()],
            ),
          ),
        ],
      ),
    );
  }
}
