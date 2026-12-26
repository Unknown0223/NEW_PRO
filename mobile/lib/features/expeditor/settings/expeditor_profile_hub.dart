import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/auth/session.dart';
import '../../attendance/attendance_api_service.dart';
import '../../attendance/attendance_hub_chrome.dart';
import '../../attendance/punch_face_result.dart';
import '../config/expeditor_config_enforcement.dart';
import '../home/expeditor_sync_sheet.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';
import '../sync/expeditor_sync_provider.dart';
import 'expeditor_profile_shortcuts.dart';
import 'expeditor_settings_rows.dart';

/// Stitch `profil_va_sozlamalar` — profil kartasi, smena/GPS va bo'limlar.
class ExpeditorProfileHub extends ConsumerWidget {
  const ExpeditorProfileHub({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final session = ref.watch(sessionProvider);
    final policy = ExpeditorConfigPolicy.fromMobileConfig(session.mobileConfig);
    final share = ulashishShortcutWave1();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _IdentityCard(session: session),
        const SizedBox(height: TzSpace.lg),
        TzSettingsGroup(
          children: [
            _shiftRow(context, ref),
            _gpsRow(session),
          ],
        ),
        const SizedBox(height: TzSpace.lg),
        TzSettingsGroup(
          children: [
            TzSettingsRow(
              icon: Icons.verified_user_outlined,
              iconColor: TzColors.primary,
              title: expeditorLabel('Табель и отметка', 'Tabel va otmetka'),
              onTap: () => context.push('/attendance'),
            ),
            TzSettingsRow(
              icon: Icons.inventory_2_outlined,
              title: expeditorLabel('Остаток в машине', 'Mashinadagi qoldiq'),
              onTap: () => context.go('/deliveries'),
            ),
            TzSettingsRow(
              icon: Icons.history,
              title: expeditorLabel(
                'Черновики',
                'Chornoviklar',
              ),
              onTap: () => context.push('/exp-unfinished'),
            ),
            TzSettingsRow(
              icon: Icons.local_shipping_outlined,
              title: expeditorLabel('Доставка', 'Yetkazish'),
              onTap: () => context.push('/exp-queue'),
            ),
            TzSettingsRow(
              icon: Icons.assignment_return_outlined,
              title: expeditorLabel(
                'Возвраты и полка',
                'Qaytarishlar va polkadan olish',
              ),
              onTap: () => context.push('/returns'),
            ),
            TzSettingsRow(
              icon: Icons.receipt_long_outlined,
              title: expeditorLabel('Должники', 'Qarzdorlar'),
              onTap: () => context.go('/debtors'),
            ),
            if (policy.paymentsEnabled)
              TzSettingsRow(
                icon: Icons.payments_outlined,
                iconColor: TzColors.warning,
                title: expeditorLabel(
                  'Изменение оплаты',
                  'To\'lovni o\'zgartirish',
                ),
                onTap: () => context.push('/payments'),
              ),
            if (share.enabled)
              TzSettingsRow(
                icon: Icons.share_outlined,
                iconColor: TzColors.secondary,
                title: share.label,
                subtitle: expeditorLabel(
                  'Передать заказы другому экспедитору',
                  'Zakazlarni boshqa ekspeditorga berish',
                ),
                onTap: () => context.push('/exp-share'),
              ),
            TzSettingsRow(
              icon: Icons.cloud_sync_outlined,
              iconColor: TzColors.primary,
              title: expeditorLabel(
                'Полная синхронизация',
                'To\'liq sinxronlash',
              ),
              subtitle: _lastSyncLabel(session.lastSyncAt),
              onTap: () async {
                final full = await ExpeditorSyncSheet.show(context);
                if (full == null) return;
                final notifier = ref.read(expeditorSyncProvider.notifier);
                if (notifier.isRunning) return;
                await notifier.run(full: full);
              },
            ),
          ],
        ),
      ],
    );
  }

  Widget _shiftRow(BuildContext context, WidgetRef ref) {
    final st = ref.exists(mobileAttendanceStateProvider)
        ? ref.watch(mobileAttendanceStateProvider).valueOrNull
        : null;
    final punches = st?.todayPunches ?? const <Map<String, dynamic>>[];
    final hasIn = attendanceHasValidIn(punches);
    final inTime = attendancePunchClockLabel(punches, direction: 'IN');
    final outTime = attendancePunchClockLabel(punches, direction: 'OUT');
    final active = hasIn && outTime == '—';
    final String title;
    final String subtitle;
    if (active) {
      title = expeditorLabel('Смена активна', 'Ish smenasi faol');
      subtitle = expeditorLabel('Начало: $inTime', 'Boshlandi: $inTime');
    } else if (hasIn) {
      title = expeditorLabel('Смена', 'Ish smenasi');
      subtitle = expeditorLabel('Уход: $outTime', 'Ketdi: $outTime');
    } else {
      title = expeditorLabel('Смена', 'Ish smenasi');
      subtitle = expeditorLabel(
        'Отметка прихода и ухода',
        'Kelish va ketish otmetkasi',
      );
    }
    return TzSettingsRow(
      icon: Icons.work_history_outlined,
      iconColor: TzColors.success,
      title: title,
      subtitle: subtitle,
      titleStyle: TzText.labelLg,
      onTap: () => context.push('/attendance'),
      trailing: active
          ? const Icon(Icons.check_circle, size: 22, color: TzColors.primary)
          : null,
      showChevron: !active,
    );
  }

  Widget _gpsRow(SessionState session) {
    final gpsOn = session.mobileConfig?.gps.trackingEnabled ?? false;
    final gpsSec = session.mobileConfig?.gps.trackingIntervalSec ?? 300;
    return TzSettingsRow(
      icon: Icons.my_location,
      iconColor: TzColors.primary,
      title: expeditorLabel('GPS слежение', 'GPS kuzatuv'),
      titleStyle: TzText.labelLg,
      subtitle: gpsOn
          ? expeditorLabel(
              'Передача каждые $gpsSec с',
              'Har $gpsSec soniyada uzatilmoqda',
            )
          : expeditorLabel('Выключено', 'O\'chiq'),
      trailing: TzStatusPill.onOff(gpsOn),
    );
  }

  String? _lastSyncLabel(String? raw) {
    final dt = DateTime.tryParse(raw ?? '')?.toLocal();
    if (dt == null) return null;
    String two(int v) => v.toString().padLeft(2, '0');
    final stamp =
        '${two(dt.day)}.${two(dt.month)}, ${two(dt.hour)}:${two(dt.minute)}';
    return expeditorLabel('Последняя: $stamp', 'Oxirgi: $stamp');
  }
}

class _IdentityCard extends StatelessWidget {
  const _IdentityCard({required this.session});

  final SessionState session;

  @override
  Widget build(BuildContext context) {
    final user = session.user;
    final name = (user?.name ?? '').trim();
    final role = expeditorLabel('Экспедитор', 'Ekspeditor');
    final tenant = (session.tenantName ?? user?.tenantName ?? '').trim();
    final code = (user?.code ?? '').trim();
    return Container(
      padding: const EdgeInsets.all(TzSpace.lg),
      decoration: BoxDecoration(
        color: TzColors.surfaceLowest,
        borderRadius: BorderRadius.circular(TzRadius.lg),
        border: Border.all(color: TzColors.outlineVariant),
      ),
      child: Row(
        children: [
          Container(
            width: 56,
            height: 56,
            alignment: Alignment.center,
            decoration: const BoxDecoration(
              color: TzColors.primary,
              shape: BoxShape.circle,
            ),
            child: Text(
              _initials(name),
              style: TzText.headlineMd.copyWith(color: TzColors.onPrimary),
            ),
          ),
          const SizedBox(width: TzSpace.md),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(name.isEmpty ? role : name, style: TzText.titleLg),
                const SizedBox(height: 2),
                Text(
                  tenant.isEmpty ? role : '$role • $tenant',
                  style: TzText.bodySm.copyWith(
                    color: TzColors.onSurfaceVariant,
                  ),
                ),
                if (code.isNotEmpty) ...[
                  const SizedBox(height: 2),
                  Text(
                    code,
                    style: TzText.monoSm.copyWith(color: TzColors.primary),
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }

  static String _initials(String name) {
    final parts =
        name.split(RegExp(r'\s+')).where((p) => p.isNotEmpty).toList();
    if (parts.isEmpty) return 'E';
    final first = parts.first.substring(0, 1);
    final second = parts.length > 1 ? parts[1].substring(0, 1) : '';
    return (first + second).toUpperCase();
  }
}
