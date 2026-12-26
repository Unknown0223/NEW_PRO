import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/api/mobile_api.dart';
import '../../core/time/work_region_time.dart';
import '../agent/tabel/tabel_format.dart';
import '../agent/tabel/tabel_provider.dart';
import '../expeditor/shared/tezyuk_expeditor_chrome.dart';
import '../expeditor/shared/tezyuk_stitch.dart';
import 'attendance_month_calendar.dart';

/// Stitch «Oylik tabel»: umumiy filtrlar + Ro'yxat / Kalendar.
class AttendanceMonthTabelCard extends ConsumerStatefulWidget {
  const AttendanceMonthTabelCard({super.key});

  @override
  ConsumerState<AttendanceMonthTabelCard> createState() =>
      _AttendanceMonthTabelCardState();
}

class _AttendanceMonthTabelCardState
    extends ConsumerState<AttendanceMonthTabelCard> {
  bool _calendar = false;
  String _status = 'all';
  DateTime? _from;
  DateTime? _to;
  AgentTimesheetDay? _picked;

  bool get _dirty => _status != 'all' || _from != null || _to != null;

  bool _match(AgentTimesheetDay d) {
    final date = DateTime.tryParse(d.date);
    if (date == null) return false;
    if (_from != null && date.isBefore(_from!)) return false;
    if (_to != null && date.isAfter(_to!)) return false;
    return _status == 'all' || d.status == _status;
  }

  @override
  Widget build(BuildContext context) {
    final async = ref.watch(tabelDataProvider);
    final month = ref.watch(tabelMonthProvider);
    final today = serverTodayKey();
    final days = (async.valueOrNull?.days ?? const <AgentTimesheetDay>[])
        .where((d) => d.date.compareTo(today) <= 0 && d.status.isNotEmpty)
        .toList()
      ..sort((a, b) => b.date.compareTo(a.date));
    final filtered = days.where(_match).toList();
    final minutes = filtered.fold<int>(0, (s, d) => s + d.workedMinutes);
    final monthName = tabelMonthTitle(month).split(' ').first;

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
                child: InkWell(
                  onTap: () => context.push('/tabel'),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Flexible(
                            child: Text(
                              expeditorLabel(
                                'Табель: $monthName',
                                '$monthName tabel',
                              ),
                              style: TzText.titleMd,
                            ),
                          ),
                          const Icon(
                            Icons.chevron_right,
                            size: 18,
                            color: TzColors.outline,
                          ),
                        ],
                      ),
                      Text(
                        expeditorLabel(
                          '${filtered.length} дн • ${(minutes / 60).round()} ч',
                          '${filtered.length} ta kun • ${(minutes / 60).round()} soat',
                        ),
                        style: TzText.labelSm.copyWith(color: TzColors.primary),
                      ),
                    ],
                  ),
                ),
              ),
              _viewSwitch(),
            ],
          ),
          const SizedBox(height: TzSpace.md),
          _filters(days),
          const SizedBox(height: TzSpace.md),
          if (async.isLoading && days.isEmpty)
            const Padding(
              padding: EdgeInsets.all(TzSpace.lg),
              child: Center(child: CircularProgressIndicator()),
            )
          else if (_calendar)
            AttendanceMonthCalendar(
              days: async.valueOrNull?.days ?? const [],
              today: today,
              matches: _match,
              filtersActive: _dirty,
              picked: _picked,
              onPick: (d) => setState(() => _picked = d),
            )
          else
            _listView(filtered),
        ],
      ),
    );
  }

  Widget _viewSwitch() {
    Widget tab(bool cal, IconData icon, String label) {
      final active = _calendar == cal;
      return GestureDetector(
        onTap: () => setState(() => _calendar = cal),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
          decoration: BoxDecoration(
            color: active ? TzColors.surfaceLowest : Colors.transparent,
            borderRadius: BorderRadius.circular(TzRadius.sm),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(
                icon,
                size: 16,
                color: active ? TzColors.primary : TzColors.onSurfaceVariant,
              ),
              const SizedBox(width: 4),
              Text(
                label,
                style: TzText.labelSm.copyWith(
                  color: active ? TzColors.primary : TzColors.onSurfaceVariant,
                ),
              ),
            ],
          ),
        ),
      );
    }

    return Container(
      padding: const EdgeInsets.all(TzSpace.xs),
      decoration: BoxDecoration(
        color: TzColors.surfaceContainer,
        borderRadius: BorderRadius.circular(TzRadius.md),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          tab(false, Icons.view_list, expeditorLabel('Список', 'Ro\'yxat')),
          const SizedBox(width: TzSpace.xs),
          tab(true, Icons.calendar_month, expeditorLabel('Календарь', 'Kalendar')),
        ],
      ),
    );
  }

  Widget _filters(List<AgentTimesheetDay> days) {
    final statuses = days.map((d) => d.status).toSet().toList()..sort();
    final month = ref.read(tabelMonthProvider);
    final first = DateTime.tryParse('$month-01') ?? DateTime.now();
    final last = DateTime(first.year, first.month + 1, 0);
    Future<void> pick(bool from) async {
      final picked = await showDatePicker(
        context: context,
        initialDate: (from ? _from : _to) ?? (from ? first : last),
        firstDate: first,
        lastDate: last,
      );
      if (picked == null || !mounted) return;
      setState(() => from ? _from = picked : _to = picked);
    }

    Widget dateBox(DateTime? v, DateTime fallback, bool from) {
      final d = v ?? fallback;
      String two(int x) => x.toString().padLeft(2, '0');
      return Expanded(
        child: InkWell(
          onTap: () => pick(from),
          child: Container(
            height: 36,
            padding: const EdgeInsets.symmetric(horizontal: TzSpace.sm),
            alignment: Alignment.centerLeft,
            decoration: _fieldBox(),
            child: Text(
              '${two(d.day)}.${two(d.month)}.${d.year}',
              style: TzText.monoSm,
            ),
          ),
        ),
      );
    }

    return Container(
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: TzColors.surfaceLow,
        borderRadius: BorderRadius.circular(TzRadius.md),
        border: Border.all(color: TzColors.outlineVariant),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  expeditorLabel('Общие фильтры', 'Umumiy filtrlar'),
                  style: TzText.labelSm
                      .copyWith(color: TzColors.onSurfaceVariant),
                ),
              ),
              if (_dirty)
                GestureDetector(
                  onTap: () => setState(() {
                    _status = 'all';
                    _from = null;
                    _to = null;
                  }),
                  child: Text(
                    expeditorLabel('Сбросить', 'Tozalash'),
                    style: TzText.labelSm.copyWith(color: TzColors.primary),
                  ),
                ),
            ],
          ),
          const SizedBox(height: TzSpace.sm),
          Row(
            children: [
              dateBox(_from, first, true),
              const SizedBox(width: 6),
              dateBox(_to, last, false),
            ],
          ),
          const SizedBox(height: 6),
          Container(
            height: 36,
            padding: const EdgeInsets.symmetric(horizontal: TzSpace.sm),
            decoration: _fieldBox(),
            child: DropdownButtonHideUnderline(
              child: DropdownButton<String>(
                value: statuses.contains(_status) ? _status : 'all',
                isExpanded: true,
                style: TzText.labelSm,
                items: [
                  DropdownMenuItem(
                    value: 'all',
                    child: Text(
                      expeditorLabel('Все статусы', 'Barcha holatlar'),
                    ),
                  ),
                  for (final s in statuses)
                    DropdownMenuItem(value: s, child: Text(tabelStitchStatusLabel(s))),
                ],
                onChanged: (v) => setState(() => _status = v ?? 'all'),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _listView(List<AgentTimesheetDay> rows) {
    final head = TzText.labelSm.copyWith(color: TzColors.onSurfaceVariant);
    if (rows.isEmpty) {
      return Padding(
        padding: const EdgeInsets.symmetric(vertical: TzSpace.lg),
        child: Text(
          expeditorLabel(
            'По выбранному фильтру записей нет',
            'Tanlangan filtr bo\'yicha tabel yozuvi topilmadi',
          ),
          textAlign: TextAlign.center,
          style: TzText.bodySm.copyWith(color: TzColors.onSurfaceVariant),
        ),
      );
    }
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.symmetric(vertical: TzSpace.sm),
          child: Row(
            children: [
              Expanded(child: Text(expeditorLabel('Дата', 'Sana'), style: head)),
              Expanded(child: Text(expeditorLabel('Часы', 'Soat'), style: head)),
              Expanded(
                flex: 2,
                child: Text(
                  expeditorLabel('Статус', 'Holat'),
                  textAlign: TextAlign.right,
                  style: head,
                ),
              ),
            ],
          ),
        ),
        for (final d in rows) ...[
          const Divider(height: 1, color: TzColors.outlineVariant),
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 10),
            child: Row(
              children: [
                Expanded(child: Text(tabelStitchDdMm(d.date), style: TzText.monoSm)),
                Expanded(
                  child: Text(
                    tabelStitchHm(d.workedMinutes),
                    style: TzText.monoSm
                        .copyWith(color: TzColors.onSurfaceVariant),
                  ),
                ),
                Expanded(
                  flex: 2,
                  child: Align(
                    alignment: Alignment.centerRight,
                    child: TabelStitchBadge(status: d.status),
                  ),
                ),
              ],
            ),
          ),
        ],
      ],
    );
  }

  static BoxDecoration _fieldBox() => BoxDecoration(
        color: TzColors.surfaceLowest,
        borderRadius: BorderRadius.circular(TzRadius.md),
        border: Border.all(color: TzColors.outlineVariant),
      );
}
