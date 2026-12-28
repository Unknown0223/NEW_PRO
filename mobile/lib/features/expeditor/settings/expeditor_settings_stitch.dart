import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/app/app_build_info.dart';
import '../../../core/auth/session.dart';
import '../../../core/config/mobile_config.dart';
import '../../../core/prefs/agent_local_prefs_provider.dart';
import '../../auth/auth_provider.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';
import '../shell/expeditor_drawer.dart';
import 'expeditor_biometric_row.dart';
import 'expeditor_profile_hub.dart';
import 'expeditor_settings_rows.dart';

/// Stitch `profil_va_sozlamalar` — to'liq sahifa (TezYuk ekspeditor).
class ExpeditorSettingsStitchPage extends ConsumerWidget {
  const ExpeditorSettingsStitchPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final cfg = ref.watch(sessionProvider.select((s) => s.mobileConfig));
    final locale = ref.watch(agentLocalPrefsProvider).valueOrNull?.locale ??
        expeditorUiLocale();

    return Scaffold(
      backgroundColor: TzColors.background,
      drawer: const ExpeditorDrawer(),
      appBar: TzSettingsAppBar(
        title: expeditorLabel('Профиль и настройки', 'Profil va sozlamalar'),
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(
          TzSpace.page,
          TzSpace.lg,
          TzSpace.page,
          TzSpace.section,
        ),
        children: [
          const ExpeditorProfileHub(),
          const SizedBox(height: TzSpace.lg),
          Container(
            decoration: BoxDecoration(
              color: TzColors.surfaceLowest,
              borderRadius: BorderRadius.circular(TzRadius.lg),
              border: Border.all(color: TzColors.outlineVariant),
            ),
            clipBehavior: Clip.antiAlias,
            child: Column(
              children: [
                TzSettingsRow(
                  icon: Icons.translate,
                  iconColor: TzColors.primary,
                  title: expeditorLabel('Язык приложения', 'Ilova tili'),
                  trailing: _LangSwitch(
                    value: locale,
                    onChanged: (v) => ref
                        .read(agentLocalPrefsProvider.notifier)
                        .setPrefs((p) => p.copyWith(locale: v)),
                  ),
                ),
                const ExpeditorBiometricRow(),
              ],
            ),
          ),
          const SizedBox(height: TzSpace.lg),
          _ServerConfigCard(
            cfg: cfg,
            onRefresh: () => _refreshConfig(context, ref),
          ),
          const SizedBox(height: TzSpace.lg),
          SizedBox(
            height: 48,
            child: FilledButton.icon(
              onPressed: () => ref.read(authStateProvider.notifier).logout(),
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
          const SizedBox(height: TzSpace.lg),
          FutureBuilder<String>(
            future: AppBuildInfo.versionOnly(),
            builder: (_, snap) => Text(
              snap.hasData
                  ? 'TezYuk ${expeditorLabel('Экспедитор', 'Ekspeditor')} v${snap.data}'
                  : '',
              textAlign: TextAlign.center,
              style: TzText.bodySm.copyWith(color: TzColors.onSurfaceVariant),
            ),
          ),
        ],
      ),
    );
  }

  Future<void> _refreshConfig(BuildContext context, WidgetRef ref) async {
    final messenger = ScaffoldMessenger.of(context);
    await ref.read(authStateProvider.notifier).refreshMobileConfig();
    messenger.showSnackBar(
      SnackBar(
        content: Text(
          expeditorLabel('Настройки обновлены', 'Sozlamalar yangilandi'),
        ),
      ),
    );
  }
}

class _LangSwitch extends StatelessWidget {
  const _LangSwitch({required this.value, required this.onChanged});

  final String value;
  final ValueChanged<String> onChanged;

  @override
  Widget build(BuildContext context) {
    Widget seg(String code, String label) {
      final active = value == code;
      return GestureDetector(
        onTap: active ? null : () => onChanged(code),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 120),
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
          decoration: BoxDecoration(
            color: active ? TzColors.surfaceLowest : Colors.transparent,
            borderRadius: BorderRadius.circular(TzRadius.sm),
          ),
          child: Text(
            label,
            style: TzText.labelSm.copyWith(
              color: active ? TzColors.primary : TzColors.onSurfaceVariant,
            ),
          ),
        ),
      );
    }

    return Container(
      padding: const EdgeInsets.all(2),
      decoration: BoxDecoration(
        color: TzColors.surfaceContainer,
        borderRadius: BorderRadius.circular(TzRadius.md),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [seg('uz', "O'zbek"), seg('ru', 'Русский')],
      ),
    );
  }
}

class _CfgItem {
  const _CfgItem(this.label, {this.on, this.value});

  final String label;
  final bool? on;
  final String? value;
}

class _ServerConfigCard extends StatelessWidget {
  const _ServerConfigCard({required this.cfg, required this.onRefresh});

  final MobileConfig? cfg;
  final VoidCallback onRefresh;

  bool get _bonusOfferOn {
    final mode = cfg?.orders.bonusFillMode;
    if (mode == null || mode.isEmpty) return false;
    return mode != 'free';
  }

  @override
  Widget build(BuildContext context) {
    final exp = cfg?.expeditor;
    final groups = <String, List<_CfgItem>>{
      expeditorLabel('ЗАКАЗ', 'BUYURTMA'): [
        _CfgItem(
          expeditorLabel('Предложение бонуса', 'Bonus taklifi'),
          on: _bonusOfferOn,
        ),
        _CfgItem(
          expeditorLabel('Частичный возврат', 'Qisman qaytarish'),
          on: cfg?.orders.allowPartialReturnEdit ?? false,
        ),
        _CfgItem(
          expeditorLabel('Догруз с авто', 'Mashinadan yuklash'),
          on: cfg?.orders.allowReloadFromVehicle ?? false,
        ),
        _CfgItem(
          expeditorLabel('Возврат с полки', 'Polkadan qaytarish'),
          on: cfg?.orders.allowReturnFromShelf ?? false,
        ),
        _CfgItem(
          expeditorLabel('Причина возврата', 'Qaytarish sababi'),
          on: cfg?.orders.returnReasonRequired ?? false,
        ),
      ],
      expeditorLabel('ОПЛАТА', 'TO\'LOV'): [
        _CfgItem(
          expeditorLabel('Оплата за заказ', 'Buyurtma to\'lovi'),
          on: exp?.acceptPaymentForOrder ?? true,
        ),
        _CfgItem(
          expeditorLabel('При доставке', 'Yetkazishda'),
          on: exp?.acceptPaymentOnDelivery ?? true,
        ),
        _CfgItem(
          expeditorLabel('От должников', 'Qarzdorlardan'),
          on: exp?.acceptPaymentFromDebtors ?? false,
        ),
        _CfgItem(
          expeditorLabel('Строгий способ', 'Qat\'iy usul'),
          on: exp?.deliveryPaymentMethodStrict ?? false,
        ),
        _CfgItem(
          expeditorLabel('Валюта', 'Valyuta'),
          value: exp?.currencySymbol ?? expeditorLabel('сум', "so'm"),
        ),
      ],
      expeditorLabel('НАКЛАДНЫЕ', 'YUKXAT'): [
        _CfgItem(
          expeditorLabel('Face ID / отпечаток', 'Face ID / barmoq izi'),
          on: exp?.fingerprintRequiredForShipmentConfirm ?? false,
        ),
      ],
      expeditorLabel('КЛИЕНТ', 'MIJOZ'): [
        _CfgItem(
          expeditorLabel('Смена локации', 'Joylashuvni o\'zgartirish'),
          on: cfg?.client.canChangeClientLocation ?? false,
        ),
        _CfgItem(
          expeditorLabel('Баланс клиента', 'Mijoz balansi'),
          on: cfg?.client.showBalance ?? true,
        ),
      ],
      expeditorLabel('ЛОКАЦИЯ', 'LOKATSIYA'): [
        _CfgItem(
          expeditorLabel('Интервал', 'Interval'),
          value:
              '${cfg?.gps.trackingIntervalSec ?? 300} ${expeditorLabel('с', 's')}',
        ),
        _CfgItem(
          expeditorLabel('Всегда включен', 'Doim yoqilgan'),
          on: cfg?.gps.alwaysOn ?? false,
        ),
        _CfgItem(
          expeditorLabel('Отслеживание', 'Kuzatish'),
          on: cfg?.gps.trackingEnabled ?? false,
        ),
      ],
    };

    return Container(
      padding: const EdgeInsets.all(TzSpace.lg),
      decoration: BoxDecoration(
        color: TzColors.surfaceLowest,
        borderRadius: BorderRadius.circular(TzRadius.lg),
        border: Border.all(color: TzColors.outlineVariant),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  expeditorLabel(
                    'Конфигурация сервера',
                    'Server konfiguratsiyasi',
                  ),
                  style: TzText.titleMd,
                ),
              ),
              InkResponse(
                onTap: onRefresh,
                radius: 18,
                child: const Padding(
                  padding: EdgeInsets.all(4),
                  child: Icon(Icons.sync, size: 18, color: TzColors.outline),
                ),
              ),
              const SizedBox(width: TzSpace.xs),
              TzStatusPill(
                label: expeditorLabel('Админ', 'Admin'),
                background: TzColors.surfaceContainer,
                foreground: TzColors.onSurfaceVariant,
              ),
            ],
          ),
          for (final e in groups.entries) ...[
            const SizedBox(height: TzSpace.md),
            Text(
              e.key,
              style: TzText.labelSm.copyWith(color: TzColors.onSurfaceVariant),
            ),
            const SizedBox(height: 6),
            _grid(e.value),
          ],
          const SizedBox(height: TzSpace.md),
          Text(
            expeditorLabel(
              'Эти настройки может изменить только модератор в веб-конфигурации.',
              'Ushbu sozlamalarni faqat moderator veb konfiguratsiyada o\'zgartiradi.',
            ),
            style: TzText.bodySm.copyWith(color: TzColors.onSurfaceVariant),
          ),
        ],
      ),
    );
  }

  Widget _grid(List<_CfgItem> items) {
    final rows = <Widget>[];
    for (var i = 0; i < items.length; i += 2) {
      if (rows.isNotEmpty) rows.add(const SizedBox(height: TzSpace.sm));
      rows.add(
        IntrinsicHeight(
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Expanded(child: _tile(items[i])),
              const SizedBox(width: TzSpace.sm),
              Expanded(
                child: i + 1 < items.length
                    ? _tile(items[i + 1])
                    : const SizedBox.shrink(),
              ),
            ],
          ),
        ),
      );
    }
    return Column(children: rows);
  }

  Widget _tile(_CfgItem item) {
    final on = item.on;
    final status = item.value ??
        (on == true
            ? expeditorLabel('ВКЛ', 'FAOL')
            : expeditorLabel('ВЫКЛ', 'O\'CHIQ'));
    final color = item.value != null
        ? TzColors.onSurface
        : (on == true ? TzColors.success : TzColors.onSurfaceVariant);
    return Container(
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: TzColors.surfaceLow,
        borderRadius: BorderRadius.circular(TzRadius.md),
      ),
      child: Row(
        children: [
          Expanded(child: Text(item.label, style: TzText.labelSm)),
          const SizedBox(width: 6),
          Text(status, style: TzText.monoSm.copyWith(color: color)),
        ],
      ),
    );
  }
}
