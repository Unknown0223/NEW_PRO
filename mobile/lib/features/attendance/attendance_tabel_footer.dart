import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../expeditor/shared/tezyuk_expeditor_chrome.dart';
import 'attendance_hub_chrome.dart';

/// Stitch `tabel_va_otmetka` — oylik tabelga o'tish.
class AttendanceTabelFooter extends StatelessWidget {
  const AttendanceTabelFooter({super.key});

  @override
  Widget build(BuildContext context) {
    return Material(
      color: attendanceCardBg(),
      child: InkWell(
        onTap: () => context.push('/tabel'),
        child: Container(
          width: double.infinity,
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
          decoration: BoxDecoration(
            border: Border(top: BorderSide(color: attendanceOutline())),
          ),
          child: Row(
            children: [
              Icon(Icons.calendar_month, color: attendanceBrandPrimary()),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      expeditorLabel('Табель за месяц', 'Shu oy tabeli'),
                      style: TextStyle(
                        fontWeight: FontWeight.w800,
                        color: attendanceOnSurface(),
                      ),
                    ),
                    Text(
                      expeditorLabel(
                        'Список и календарь прихода / ухода',
                        'Ro\'yxat va kalendar — kelish / ketish',
                      ),
                      style: TextStyle(
                        fontSize: 12,
                        color: attendanceOnSurfaceVariant(),
                      ),
                    ),
                  ],
                ),
              ),
              Icon(Icons.chevron_right, color: attendanceOnSurfaceVariant()),
            ],
          ),
        ),
      ),
    );
  }
}
