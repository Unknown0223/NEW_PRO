import 'package:flutter_test/flutter_test.dart';
import 'package:salesdoc_mobile/features/attendance/attendance_hub_chrome.dart';
import 'package:salesdoc_mobile/features/attendance/punch_face_result.dart';

void main() {
  group('attendanceNextPunchDirection', () {
    test('bo‘sh kun → IN', () {
      expect(attendanceNextPunchDirection(const []), 'IN');
    });

    test('faqat invalid → IN', () {
      expect(
        attendanceNextPunchDirection([
          {'direction': 'IN', 'is_valid': false},
        ]),
        'IN',
      );
    });

    test('birinchi valid IN dan keyin → OUT (cheksiz)', () {
      expect(
        attendanceNextPunchDirection([
          {'direction': 'IN', 'is_valid': true},
        ]),
        'OUT',
      );
      expect(
        attendanceNextPunchDirection([
          {'direction': 'IN', 'is_valid': true},
          {'direction': 'OUT', 'is_valid': true},
        ]),
        'OUT',
      );
      expect(
        attendanceNextPunchDirection([
          {'direction': 'IN', 'is_valid': true},
          {'direction': 'OUT', 'role_in_day': 'estimated_out', 'is_valid': true},
          {'direction': 'OUT', 'is_valid': true},
        ]),
        'OUT',
      );
    });
  });

  group('attendancePunchBlocksFurther', () {
    test('IN+OUT juftligi keyingi otmetkani bloklamaydi', () {
      expect(
        attendancePunchBlocksFurther([
          {'direction': 'IN', 'is_valid': true},
          {'direction': 'OUT', 'is_valid': true},
        ]),
        isFalse,
      );
    });
  });

  group('attendancePunchClockLabel multi-punch', () {
    test('IN — birinchi, OUT — oxirgi; occurred_at o‘qiladi', () {
      final punches = [
        {
          'direction': 'IN',
          'role_in_day': 'in',
          'occurred_at': '2026-11-30T02:46:00.000Z',
        },
        {
          'direction': 'OUT',
          'role_in_day': 'estimated_out',
          'occurred_at': '2026-11-30T02:47:00.000Z',
        },
        {
          'direction': 'OUT',
          'role_in_day': 'out',
          'occurred_at': '2026-11-30T12:05:00.000Z',
        },
      ];
      expect(
        attendancePunchClockLabel(punches, direction: 'IN'),
        isNot('—'),
      );
      final out = attendancePunchClockLabel(punches, direction: 'OUT');
      expect(out, isNot('—'));
      // Oxirgi OUT (12:05 local UTC+5 = 17:05) — birinchi OUT emas.
      final firstOut = attendancePunchClockLabel(
        [punches[1]],
        direction: 'OUT',
      );
      expect(out, isNot(firstOut));
      expect(out, attendancePunchClockLabel([punches[2]], direction: 'OUT'));
    });
  });

  group('attendancePunchListDirection', () {
    test('in → IN, estimated_out/out → OUT', () {
      expect(
        attendancePunchListDirection({'direction': 'IN', 'role_in_day': 'in'}),
        'IN',
      );
      expect(
        attendancePunchListDirection({
          'direction': 'OUT',
          'role_in_day': 'estimated_out',
        }),
        'OUT',
      );
      expect(
        attendancePunchListDirection({'role_in_day': 'out'}),
        'OUT',
      );
    });
  });
}
