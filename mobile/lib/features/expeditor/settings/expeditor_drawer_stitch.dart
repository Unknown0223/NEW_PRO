import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/auth/session.dart';
import '../../auth/auth_provider.dart';
import '../config/expeditor_config_enforcement.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';
import 'expeditor_profile_shortcuts.dart';
import 'expeditor_settings_rows.dart';

/// Stitch menyu tanasi — `profil_va_sozlamalar` bo'limlar ro'yxati uslubida.
class ExpeditorDrawerStitchBody extends ConsumerWidget {
  const ExpeditorDrawerStitchBody({
    super.key,
    required this.go,
    required this.version,
  });

  final void Function(String path, {bool push}) go;
  final String version;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final session = ref.watch(sessionProvider);
    final policy = ExpeditorConfigPolicy.fromMobileConfig(session.mobileConfig);
    final name = (session.user?.name ?? '').trim();
    final tenant = (session.tenantName ?? session.user?.tenantName ?? '').trim();
    final share = ulashishShortcutWave1();
    final role = expeditorLabel('Экспедитор', 'Ekspeditor');

    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(
            TzSpace.page,
            TzSpace.md,
            TzSpace.page,
            0,
          ),
          child: Row(
            children: [
              _chip(Icons.arrow_back, () => Navigator.pop(context)),
              const SizedBox(width: TzSpace.md),
              Expanded(
                child: Text(
                  expeditorLabel('Меню', 'Menyu'),
                  style: TzText.titleLg.copyWith(fontFamily: TzFonts.display),
                ),
              ),
              _chip(Icons.edit_outlined, () => go('/profile')),
            ],
          ),
        ),
        const SizedBox(height: TzSpace.md),
        const Divider(height: 1, color: TzColors.outlineVariant),
        Expanded(
          child: ListView(
            padding: const EdgeInsets.fromLTRB(
              TzSpace.page,
              TzSpace.lg,
              TzSpace.page,
              TzSpace.lg,
            ),
            children: [
              Container(
                padding: const EdgeInsets.all(TzSpace.lg),
                decoration: tzCard(),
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
                        style: TzText.headlineMd
                            .copyWith(color: TzColors.onPrimary),
                      ),
                    ),
                    const SizedBox(width: TzSpace.md),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            name.isEmpty ? role : name,
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: TzText.titleLg,
                          ),
                          Text(
                            tenant.isEmpty ? role : '$role • $tenant',
                            style: TzText.bodySm
                                .copyWith(color: TzColors.onSurfaceVariant),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: TzSpace.lg),
              TzSettingsGroup(
                children: [
                  TzSettingsRow(
                    icon: Icons.home_outlined,
                    iconColor: TzColors.primary,
                    title: expeditorLabel('Главная', 'Bosh sahifa'),
                    onTap: () => go('/home'),
                  ),
                  TzSettingsRow(
                    icon: Icons.add_location_alt_outlined,
                    title: expeditorLabel(
                      'Дополнительные визиты',
                      'Qo\'shimcha tashriflar',
                    ),
                    onTap: () => go('/visits'),
                  ),
                  if (policy.paymentsEnabled)
                    TzSettingsRow(
                      icon: Icons.payments_outlined,
                      iconColor: TzColors.warning,
                      title: expeditorLabel(
                        'Изменение оплаты',
                        'To\'lovni o\'zgartirish',
                      ),
                      onTap: () => go('/payments', push: true),
                    ),
                  TzSettingsRow(
                    icon: Icons.assignment_return_outlined,
                    title: expeditorLabel('Возвраты', 'Qaytarishlar'),
                    onTap: () => go('/returns', push: true),
                  ),
                  TzSettingsRow(
                    icon: Icons.fact_check_outlined,
                    title: expeditorLabel(
                      'Мои возвраты',
                      'Mening qaytarishlarim',
                    ),
                    onTap: () => go('/my-returns', push: true),
                  ),
                  TzSettingsRow(
                    icon: Icons.local_shipping_outlined,
                    title: expeditorLabel('Доставка', 'Yetkazish'),
                    onTap: () => go('/exp-queue', push: true),
                  ),
                  TzSettingsRow(
                    icon: Icons.inventory_2_outlined,
                    title: expeditorLabel(
                      'Остаток в машине',
                      'Mashinadagi qoldiq',
                    ),
                    onTap: () => go('/deliveries'),
                  ),
                  TzSettingsRow(
                    icon: Icons.history,
                    title: expeditorLabel(
                      'Черновики',
                      'Chornoviklar',
                    ),
                    onTap: () => go('/exp-unfinished', push: true),
                  ),
                  TzSettingsRow(
                    icon: Icons.verified_user_outlined,
                    iconColor: TzColors.primary,
                    title: expeditorLabel(
                      'Табель и отметка',
                      'Tabel va otmetka',
                    ),
                    onTap: () => go('/attendance', push: true),
                  ),
                ],
              ),
              const SizedBox(height: TzSpace.lg),
              TzSettingsGroup(
                children: [
                  TzSettingsRow(
                    icon: Icons.share_outlined,
                    iconColor: TzColors.secondary,
                    title: share.label,
                    onTap:
                        share.enabled ? () => go('/exp-share', push: true) : null,
                  ),
                  TzSettingsRow(
                    icon: Icons.settings_outlined,
                    title: expeditorLabel(
                      'Профиль и настройки',
                      'Profil va sozlamalar',
                    ),
                    onTap: () => go('/exp-settings', push: true),
                  ),
                ],
              ),
              const SizedBox(height: TzSpace.lg),
              SizedBox(
                height: 48,
                child: FilledButton.icon(
                  onPressed: () async {
                    Navigator.pop(context);
                    await ref.read(authStateProvider.notifier).logout();
                  },
                  style: FilledButton.styleFrom(
                    backgroundColor: TzColors.errorContainer,
                    foregroundColor: TzColors.onErrorContainer,
                    textStyle: TzText.labelLg,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(TzRadius.md),
                    ),
                  ),
                  icon: const Icon(Icons.logout, size: 20),
                  label: Text(
                    expeditorLabel('Выйти', 'Hisobdan chiqish'),
                  ),
                ),
              ),
              if (version.isNotEmpty) ...[
                const SizedBox(height: TzSpace.lg),
                Text(
                  'TezYuk $role v$version',
                  textAlign: TextAlign.center,
                  style: TzText.bodySm
                      .copyWith(color: TzColors.onSurfaceVariant),
                ),
              ],
            ],
          ),
        ),
      ],
    );
  }

  static Widget _chip(IconData icon, VoidCallback onTap) {
    return Material(
      color: TzColors.surfaceLowest,
      borderRadius: BorderRadius.circular(TzRadius.md),
      child: InkWell(
        borderRadius: BorderRadius.circular(TzRadius.md),
        onTap: onTap,
        child: Container(
          width: 44,
          height: 44,
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(TzRadius.md),
            border: Border.all(color: TzColors.outlineVariant),
          ),
          child: Icon(icon, size: 22, color: TzColors.onSurface),
        ),
      ),
    );
  }

  static String _initials(String name) {
    final parts =
        name.split(RegExp(r'\s+')).where((p) => p.isNotEmpty).toList();
    if (parts.isEmpty) return 'E';
    final second = parts.length > 1 ? parts[1].substring(0, 1) : '';
    return (parts.first.substring(0, 1) + second).toUpperCase();
  }
}
