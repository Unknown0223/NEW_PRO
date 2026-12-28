import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/auth/biometric_preferences.dart';
import '../../../core/auth/biometric_service.dart';
import '../../../core/ui/agent_ui.dart';
import '../../auth/auth_provider.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';
import 'expeditor_settings_rows.dart';

/// Stitch «Biometrik tez kirish» qatori — [BiometricQuickLoginTile] mantiqi.
class ExpeditorBiometricRow extends ConsumerStatefulWidget {
  const ExpeditorBiometricRow({super.key});

  @override
  ConsumerState<ExpeditorBiometricRow> createState() =>
      _ExpeditorBiometricRowState();
}

class _ExpeditorBiometricRowState extends ConsumerState<ExpeditorBiometricRow> {
  bool _loading = true;
  bool _available = false;
  bool _enabled = false;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  Future<void> _load() async {
    final bio = ref.read(biometricServiceProvider);
    final prefs = ref.read(biometricPreferencesProvider);
    final available = await bio.isAvailable();
    final enabled = available && await prefs.isEnabled();
    if (!mounted) return;
    setState(() {
      _available = available;
      _enabled = enabled;
      _loading = false;
    });
  }

  Future<void> _toggle() async {
    if (_busy) return;
    setState(() => _busy = true);
    try {
      if (!_enabled) {
        final ok =
            await ref.read(authStateProvider.notifier).enableBiometricLock();
        if (!mounted) return;
        if (ok) {
          setState(() => _enabled = true);
          showAgentToast(
            context,
            expeditorLabel(
              'Быстрый вход по биометрии включён',
              'Biometrik tez kirish yoqildi',
            ),
            accentColor: TzColors.success,
          );
        } else {
          showAgentToast(
            context,
            expeditorLabel(
              'Не удалось включить биометрию. Проверьте настройки телефона.',
              'Biometriyani yoqib bo\'lmadi. Telefon sozlamalarini tekshiring.',
            ),
            accentColor: TzColors.warning,
          );
        }
      } else {
        await ref.read(authStateProvider.notifier).disableBiometricLock();
        if (mounted) setState(() => _enabled = false);
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading || !_available) return const SizedBox.shrink();
    final row = TzSettingsRow(
      icon: Icons.fingerprint,
      title: expeditorLabel('Быстрый вход', 'Biometrik tez kirish'),
      subtitle: expeditorLabel(
        'Face ID / вход по отпечатку',
        'Face ID / Barmoq izi bilan kirish',
      ),
      onTap: _toggle,
      trailing: GestureDetector(
        onTap: _toggle,
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
          decoration: tzPill(
            _enabled ? TzColors.successContainer : TzColors.surfaceContainer,
          ),
          child: Text(
            _enabled
                ? expeditorLabel('Включено', 'Yoqilgan')
                : expeditorLabel('Выключено', 'O\'chiq'),
            style: TzText.labelSm.copyWith(
              color: _enabled
                  ? TzColors.onSuccessContainer
                  : TzColors.onSurfaceVariant,
            ),
          ),
        ),
      ),
    );
    return Column(
      children: [
        const Divider(height: 1, color: TzColors.outlineVariant),
        row,
      ],
    );
  }
}
