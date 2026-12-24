import 'package:flutter/material.dart';

import '../../core/api/mobile_api.dart';
import '../agent/tabel/tabel_format.dart';
import '../agent/tabel/tabel_status.dart';
import '../expeditor/shared/tezyuk_expeditor_chrome.dart';
import '../expeditor/shared/tezyuk_stitch.dart';

String tabelStitchStatusLabel(String s) {
  switch (s) {
    case 'worked':
      return expeditorLabel('Полный', 'To\'liq');
    case 'absent':
      return expeditorLabel('Не пришёл', 'Kelmadi');
    default:
      return tabelStatusMeta(s).label;
  }
}

(Color, Color) tabelStitchStatusColors(String s) {
  switch (s) {
    case 'worked':
      return (TzColors.successContainer, TzColors.onSuccessContainer);
    case 'half_day':
      return (TzColors.warningContainer, TzColors.onWarningContainer);
    case 'absent':
      return (TzColors.errorContainer, TzColors.onErrorContainer);
    case 'holiday':
      return (TzColors.surfaceContainer, TzColors.onSurfaceVariant);
    default:
      return (TzColors.secondaryContainer, TzColors.onSecondaryContainer);
  }
}

/// `YYYY-MM-DD` → `DD.MM`.
String tabelStitchDdMm(String ymd) {
  final p = ymd.split('-');
  return p.length == 3 ? '${p[2]}.${p[1]}' : ymd;
}

/// Minut → `H:MM` (0 bo'lsa «—»).
String tabelStitchHm(int minutes) {
  if (minutes <= 0) return '—';
  return '${minutes ~/ 60}:${(minutes % 60).toString().padLeft(2, '0')}';
}

class TabelStitchBadge extends StatelessWidget {
  const TabelStitchBadge({super.key, required this.status});

  final String status;

  @override
  Widget build(BuildContext context) {
    final (bg, fg) = tabelStitchStatusColors(status);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
      decoration: tzPill(bg),
      child: Text(
        tabelStitchStatusLabel(status),
        style: TzText.labelSm.copyWith(color: fg),
      ),
    );
  }
}

/// Stitch kalendar ko'rinishi: 7 ustun, legenda va kun tafsiloti.
class AttendanceMonthCalendar extends StatelessWidget {
  const AttendanceMonthCalendar({
    super.key,
    required this.days,
    required this.today,
    required this.matches,
    required this.filtersActive,
    required this.picked,
    required this.onPick,
  });

  final List<AgentTimesheetDay> days;
  final String today;
  final bool Function(AgentTimesheetDay) matches;
  final bool filtersActive;
  final AgentTimesheetDay? picked;
  final ValueChanged<AgentTimesheetDay> onPick;

  @override
  Widget build(BuildContext context) {
    final sorted = [...days]..sort((a, b) => a.day.compareTo(b.day));
    final lead = sorted.isEmpty ? 0 : (sorted.first.weekday - 1).clamp(0, 6);
    final muted = TzText.labelSm.copyWith(color: TzColors.onSurfaceVariant);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            for (final w in tabelWeekdayShort)
              Expanded(
                child: Text(w, textAlign: TextAlign.center, style: muted),
              ),
          ],
        ),
        const SizedBox(height: TzSpace.xs),
        GridView.count(
          crossAxisCount: 7,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          mainAxisSpacing: 4,
          crossAxisSpacing: 4,
          childAspectRatio: 1.15,
          children: [
            for (var i = 0; i < lead; i++) const SizedBox.shrink(),
            for (final d in sorted) _cell(d),
          ],
        ),
        const SizedBox(height: 10),
        Wrap(
          spacing: TzSpace.md,
          runSpacing: TzSpace.xs,
          children: [
            for (final s in const ['worked', 'half_day', 'absent'])
              _legend(s, muted),
          ],
        ),
        const SizedBox(height: 10),
        Container(
          padding: const EdgeInsets.all(10),
          decoration: BoxDecoration(
            color: TzColors.surfaceLow,
            borderRadius: BorderRadius.circular(TzRadius.md),
            border: Border.all(color: TzColors.outlineVariant),
          ),
          child: Text(_pickedText(), style: TzText.bodySm),
        ),
      ],
    );
  }

  Widget _legend(String status, TextStyle style) {
    final (bg, fg) = tabelStitchStatusColors(status);
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: 10,
          height: 10,
          decoration: BoxDecoration(
            color: bg,
            borderRadius: BorderRadius.circular(2),
            border: Border.all(color: fg),
          ),
        ),
        const SizedBox(width: 4),
        Text(tabelStitchStatusLabel(status), style: style),
      ],
    );
  }

  Widget _cell(AgentTimesheetDay d) {
    final past = d.date.compareTo(today) <= 0 && d.status.isNotEmpty;
    final (bg, fg) = past
        ? tabelStitchStatusColors(d.status)
        : (TzColors.surfaceContainer, TzColors.onSurfaceVariant);
    final dim = past ? !matches(d) : filtersActive;
    return Opacity(
      opacity: dim ? 0.3 : 1,
      child: Material(
        color: bg,
        borderRadius: BorderRadius.circular(TzRadius.md),
        child: InkWell(
          borderRadius: BorderRadius.circular(TzRadius.md),
          onTap: () => onPick(d),
          child: Center(
            child: Text('${d.day}', style: TzText.monoSm.copyWith(color: fg)),
          ),
        ),
      ),
    );
  }

  String _pickedText() {
    final d = picked;
    if (d == null) {
      return expeditorLabel(
        'Нажмите на день — появятся детали',
        'Kun ustiga bosing — tafsilot chiqadi',
      );
    }
    return '${tabelStitchDdMm(d.date)} • '
        '${expeditorLabel('Часы', 'Soat')}: ${tabelStitchHm(d.workedMinutes)} • '
        '${expeditorLabel('Статус', 'Holat')}: ${tabelStitchStatusLabel(d.status)}';
  }
}
