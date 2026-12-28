import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../../../core/time/work_region_time.dart';
import '../shared/expeditor_history_filter.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';

DateTime _dayStartUtc(DateTime d) => DateTime.utc(d.year, d.month, d.day)
    .subtract(Duration(hours: kWorkRegionUtcOffsetHours));

DateTime _dayEndUtc(DateTime d) =>
    DateTime.utc(d.year, d.month, d.day, 23, 59, 59)
        .subtract(Duration(hours: kWorkRegionUtcOffsetHours));

HistoryDateRange debtorDefaultRange() => HistoryPreset.last6Months.resolve();

bool debtorRangeContains(HistoryDateRange r, String? iso) {
  final dt = iso == null ? null : DateTime.tryParse(iso);
  if (dt == null) return true;
  final u = dt.toUtc();
  if (r.fromUtc != null && u.isBefore(r.fromUtc!)) return false;
  if (r.toUtc != null && u.isAfter(r.toUtc!)) return false;
  return true;
}

String? debtorFormatDate(String? raw, {String pattern = 'dd.MM.yyyy'}) {
  if (raw == null || raw.isEmpty) return null;
  final dt = DateTime.tryParse(raw);
  if (dt == null) return null;
  return DateFormat(pattern).format(workRegionNow(dt));
}

/// «Filtrlar» — Dan / Gacha kalendar (sana oralig'i).
class DebtorDateFilterCard extends StatelessWidget {
  final HistoryDateRange range;
  final ValueChanged<HistoryDateRange> onChanged;
  final VoidCallback? onReset;
  const DebtorDateFilterCard({
    super.key,
    required this.range,
    required this.onChanged,
    this.onReset,
  });

  Future<void> _pick(BuildContext context, bool from) async {
    final cur = from ? range.fromUtc : range.toUtc;
    final initial = workRegionNow(cur ?? DateTime.now().toUtc());
    final picked = await showDatePicker(
      context: context,
      initialDate: initial,
      firstDate: DateTime(2020),
      lastDate: DateTime(2100),
    );
    if (picked == null) return;
    var f = range.fromUtc;
    var t = range.toUtc;
    if (from) {
      f = _dayStartUtc(picked);
      if (t != null && t.isBefore(f)) t = _dayEndUtc(picked);
    } else {
      t = _dayEndUtc(picked);
      if (f != null && f.isAfter(t)) f = _dayStartUtc(picked);
    }
    onChanged(HistoryDateRange(fromUtc: f, toUtc: t));
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(TzSpace.md),
      decoration: tzCard(),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              const Icon(Icons.filter_list, size: 18, color: TzColors.primary),
              const SizedBox(width: 6),
              Expanded(
                child: Text(
                  expeditorLabel('Фильтры', 'Filtrlar'),
                  style: TzText.labelMd,
                ),
              ),
              if (onReset != null)
                GestureDetector(
                  onTap: onReset,
                  child: Text(
                    expeditorLabel('Сбросить', 'Tozalash'),
                    style: TzText.labelSm.copyWith(color: TzColors.primary),
                  ),
                ),
            ],
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: _dateField(
                  context,
                  expeditorLabel('С (календарь)', 'Dan (kalendar)'),
                  range.fromUtc,
                  true,
                ),
              ),
              const SizedBox(width: TzSpace.sm),
              Expanded(
                child: _dateField(
                  context,
                  expeditorLabel('По (календарь)', 'Gacha (kalendar)'),
                  range.toUtc,
                  false,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _dateField(
    BuildContext context,
    String label,
    DateTime? value,
    bool from,
  ) {
    final radius = BorderRadius.circular(TzRadius.md);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label,
          style: TzText.labelSm.copyWith(color: TzColors.onSurfaceVariant),
        ),
        const SizedBox(height: 4),
        Material(
          color: TzColors.surfaceLow,
          shape: RoundedRectangleBorder(
            borderRadius: radius,
            side: const BorderSide(color: TzColors.outlineVariant),
          ),
          child: InkWell(
            borderRadius: radius,
            onTap: () => _pick(context, from),
            child: SizedBox(
              height: 36,
              child: Row(
                children: [
                  const SizedBox(width: TzSpace.sm),
                  Expanded(
                    child: Text(
                      value == null
                          ? '—'
                          : DateFormat('dd.MM.yyyy')
                              .format(workRegionNow(value)),
                      style: TzText.monoSm,
                    ),
                  ),
                  const Icon(
                    Icons.calendar_today_outlined,
                    size: 16,
                    color: TzColors.onSurfaceVariant,
                  ),
                  const SizedBox(width: TzSpace.sm),
                ],
              ),
            ),
          ),
        ),
      ],
    );
  }
}
