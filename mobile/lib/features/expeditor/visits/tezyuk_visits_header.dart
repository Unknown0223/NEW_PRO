import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../../core/auth/session.dart';
import '../expeditor_providers.dart';
import '../home/expeditor_sync_sheet.dart';
import '../payments/expeditor_notifications.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';
import '../sync/expeditor_sync_provider.dart';
import 'tezyuk_visits_chrome.dart';

/// Stitch `tashriflar_va_xarita` — Top App Bar (menu, sinx vaqti, sinx, bildirishnoma).
class TzVisitsHeader extends ConsumerWidget implements PreferredSizeWidget {
  const TzVisitsHeader({super.key});

  @override
  Size get preferredSize => const Size.fromHeight(69);

  Future<void> _sync(BuildContext context, WidgetRef ref) async {
    final full = await ExpeditorSyncSheet.show(context);
    if (full == null || !context.mounted) return;
    final notifier = ref.read(expeditorSyncProvider.notifier);
    if (notifier.isRunning) return;
    unawaited(notifier.run(full: full));
  }

  int _notifCount(WidgetRef ref) {
    final items = ref.watch(expeditorReturnedPaymentsProvider).maybeWhen(
          data: (list) => list,
          orElse: () => const <Map<String, dynamic>>[],
        );
    final now = DateTime.now();
    return items.where((m) {
      final e = DateTime.tryParse(m['expires_at']?.toString() ?? '')?.toLocal();
      return e != null && e.isAfter(now);
    }).length;
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final lastSync = ref.watch(sessionProvider.select((s) => s.lastSyncAt));
    final syncAt = DateTime.tryParse(lastSync ?? '')?.toLocal();
    final count = _notifCount(ref);
    return TzPageHeader(
      leading: Builder(
        builder: (ctx) => TzIconBox(
          icon: Icons.menu,
          tooltip: expeditorLabel('Профиль и меню', 'Profil va menyu'),
          onTap: () => Scaffold.of(ctx).openDrawer(),
        ),
      ),
      title: expeditorLabel('Визиты', 'Tashriflar'),
      subtitle: syncAt == null
          ? null
          : Padding(
              padding: const EdgeInsets.only(top: 2),
              child: Row(
                children: [
                  Container(
                    width: 8,
                    height: 8,
                    decoration: const BoxDecoration(
                      color: TzColors.success,
                      shape: BoxShape.circle,
                    ),
                  ),
                  const SizedBox(width: 6),
                  Text(
                    DateFormat('HH:mm:ss').format(syncAt),
                    style: TzText.monoMd.copyWith(color: TzColors.primary),
                  ),
                ],
              ),
            ),
      trailing: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          TzIconBox(
            icon: Icons.sync,
            tone: TzIconBoxTone.filled,
            tooltip: expeditorLabel(
              'Синхронизировать данные',
              'Ma\'lumotlarni sinxronlash',
            ),
            onTap: () => _sync(context, ref),
          ),
          const SizedBox(width: TzSpace.sm),
          TzIconBox(
            icon: Icons.notifications_outlined,
            iconColor: TzColors.secondary,
            tooltip: expeditorLabel('Уведомления', 'Bildirishnomalar'),
            badge: count > 0 ? (count > 9 ? '9+' : '$count') : null,
            onTap: () => showExpeditorNotificationsSheet(context),
          ),
        ],
      ),
    );
  }
}
