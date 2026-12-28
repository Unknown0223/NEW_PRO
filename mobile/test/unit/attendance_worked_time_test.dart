import 'package:flutter_test/flutter_test.dart';
import 'package:salesdoc_mobile/features/attendance/attendance_worked_time.pure.dart';

void main() {
  final now = DateTime(2026, 12, 24, 15, 30, 10);

  group('attendanceWorkedDuration', () {
    test('IN yo‘q — null', () {
      expect(attendanceWorkedDuration(const [], now), isNull);
    });

    test('faqat IN — hozirgacha', () {
      final d = attendanceWorkedDuration(
        [
          {'direction': 'IN', 'occurred_at': '2026-12-24T08:28:00'},
        ],
        now,
      );
      expect(attendanceDurationClock(d), '07:02:10');
    });

    test('IN + OUT — oxirgi OUT gacha, invalid e’tiborsiz', () {
      final d = attendanceWorkedDuration(
        [
          {'direction': 'IN', 'occurred_at': '2026-12-24T08:00:00'},
          {'direction': 'OUT', 'occurred_at': '2026-12-24T12:00:00'},
          {'direction': 'OUT', 'occurred_at': '2026-12-24T17:15:00'},
          {
            'direction': 'IN',
            'occurred_at': '2026-12-24T07:00:00',
            'is_valid': false,
          },
        ],
        now,
      );
      expect(attendanceDurationClock(d), '09:15:00');
    });

    test('faqat HH:mm — bugungi sana bilan', () {
      final d = attendanceWorkedDuration(
        [
          {'role_in_day': 'in', 'time': '15:00'},
        ],
        now,
      );
      expect(d, const Duration(minutes: 30, seconds: 10));
    });
  });

  test('attendanceDurationClock null', () {
    expect(attendanceDurationClock(null), '--:--:--');
  });
}
