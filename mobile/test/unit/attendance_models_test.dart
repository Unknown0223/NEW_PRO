import 'package:flutter_test/flutter_test.dart';
import 'package:salesdoc_mobile/features/attendance/attendance_models.dart';

void main() {
  group('attendanceVisibleTabs', () {
    test('faqat bitta asosiy punch — Заявки yo‘q (mark-only)', () {
      expect(
        attendanceVisibleTabs(
          photoEnabled: true,
          videoEnabled: false,
          kioskAllowed: false,
        ),
        [AttendanceMethodTab.photo],
      );
      // photo > video > kiosk — bir vaqtda uchtasi emas
      expect(
        attendanceVisibleTabs(
          photoEnabled: true,
          videoEnabled: true,
          kioskAllowed: true,
        ),
        [AttendanceMethodTab.photo],
      );
      expect(
        attendanceVisibleTabs(
          photoEnabled: false,
          videoEnabled: true,
          kioskAllowed: true,
        ),
        [AttendanceMethodTab.video],
      );
      expect(
        attendanceVisibleTabs(
          photoEnabled: false,
          videoEnabled: false,
          kioskAllowed: true,
        ),
        [AttendanceMethodTab.kiosk],
      );
    });

    test('hech narsa yoqilmasa — bo‘sh (blocked)', () {
      expect(
        attendanceVisibleTabs(
          photoEnabled: false,
          videoEnabled: false,
          kioskAllowed: false,
        ),
        isEmpty,
      );
    });
  });

  group('MobileAttendanceState.fromJson allowed_methods', () {
    test('allowed_methods foto-only — mark-only tab', () {
      final st = MobileAttendanceState.fromJson({
        'allowed_methods': ['photo', 'terminal'],
        'shift': {'name': 'Смена', 'start_time': '09:00', 'end_time': '18:00'},
        'video_punch': {'enabled': true},
        'photo_punch': {'enabled': true},
        'kiosk_allowed': true,
      });
      expect(st.photoEnabled, isTrue);
      expect(st.videoEnabled, isFalse);
      expect(st.kioskAllowed, isFalse);
      expect(st.visibleTabs(), [AttendanceMethodTab.photo]);
    });
  });
}
