import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../expeditor_providers.dart';
import '../payments/expeditor_notifications.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';

const List<BoxShadow> tzShadowSm = [
  BoxShadow(color: Color(0x0D000000), blurRadius: 2, offset: Offset(0, 1)),
];

class TezyukHomeHeader extends StatelessWidget {
  final String syncLabel;
  final VoidCallback onMenu;
  final VoidCallback onSync;
  const TezyukHomeHeader({
    super.key,
    required this.syncLabel,
    required this.onMenu,
    required this.onSync,
  });

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        TezyukSquareButton(
          tooltip: expeditorLabel('Профиль и меню', 'Profil va menyu'),
          icon: Icons.menu,
          onTap: onMenu,
        ),
        const SizedBox(width: TzSpace.md),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                expeditorLabel('Главная', 'Bosh sahifa'),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TzText.titleLg.copyWith(
                  fontFamily: TzFonts.display,
                  height: 1.25,
                ),
              ),
              const SizedBox(height: 2),
              Row(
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
                    syncLabel,
                    style: TzText.monoMd.copyWith(color: TzColors.primary),
                  ),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(width: TzSpace.sm),
        TezyukSquareButton(
          tooltip: expeditorLabel('Синхронизация', 'Sinxronlash'),
          icon: Icons.sync,
          filled: true,
          onTap: onSync,
        ),
        const SizedBox(width: TzSpace.sm),
        const TezyukHomeBell(),
      ],
    );
  }
}

class TezyukSquareButton extends StatelessWidget {
  final String tooltip;
  final IconData icon;
  final VoidCallback? onTap;
  final bool filled;
  final Color? iconColor;
  const TezyukSquareButton({
    super.key,
    required this.tooltip,
    required this.icon,
    required this.onTap,
    this.filled = false,
    this.iconColor,
  });

  @override
  Widget build(BuildContext context) {
    final radius = BorderRadius.circular(TzRadius.md);
    return Tooltip(
      message: tooltip,
      child: Material(
        color: filled ? TzColors.primary : TzColors.surfaceLowest,
        shape: RoundedRectangleBorder(
          borderRadius: radius,
          side: filled
              ? BorderSide.none
              : const BorderSide(color: TzColors.outlineVariant),
        ),
        child: InkWell(
          onTap: onTap,
          borderRadius: radius,
          child: SizedBox(
            width: 44,
            height: 44,
            child: Icon(
              icon,
              size: 22,
              color: iconColor ??
                  (filled ? TzColors.onPrimary : TzColors.onSurface),
            ),
          ),
        ),
      ),
    );
  }
}

class TezyukHomeBell extends ConsumerWidget {
  const TezyukHomeBell({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final items = ref.watch(expeditorReturnedPaymentsProvider).maybeWhen(
          data: (list) => list,
          orElse: () => const <Map<String, dynamic>>[],
        );
    final now = DateTime.now();
    final count = items.where((m) {
      final e = DateTime.tryParse(m['expires_at']?.toString() ?? '')?.toLocal();
      return e != null && e.isAfter(now);
    }).length;

    return SizedBox(
      width: 44,
      height: 44,
      child: Stack(
        clipBehavior: Clip.none,
        children: [
          if (count > 0) const Positioned.fill(child: _BellWaves()),
          TezyukSquareButton(
            tooltip: expeditorLabel('Уведомления', 'Bildirishnomalar'),
            icon: Icons.notifications_outlined,
            iconColor: TzColors.secondary,
            onTap: () => showExpeditorNotificationsSheet(context),
          ),
          if (count > 0)
            Positioned(
              top: -4,
              right: -4,
              child: IgnorePointer(
                child: Container(
                  height: 20,
                  constraints: const BoxConstraints(minWidth: 20),
                  padding: const EdgeInsets.symmetric(horizontal: 4),
                  alignment: Alignment.center,
                  decoration: tzPill(TzColors.secondary),
                  child: Text(
                    count > 9 ? '9+' : '$count',
                    style: TzText.labelSm.copyWith(
                      color: TzColors.onSecondary,
                      fontFeatures: const [FontFeature.tabularFigures()],
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

class _BellWaves extends StatefulWidget {
  const _BellWaves();

  @override
  State<_BellWaves> createState() => _BellWavesState();
}

class _BellWavesState extends State<_BellWaves>
    with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 2200),
  )..repeat();

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  Widget _wave(double t, double baseAlpha) {
    final eased = Curves.easeOutCubic.transform(t);
    final scale = 0.95 + 0.95 * eased;
    final opacity = (baseAlpha * (1 - t)).clamp(0.0, 1.0);
    return Transform.scale(
      scale: scale,
      child: Container(
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: TzColors.secondary.withValues(alpha: opacity),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return IgnorePointer(
      child: AnimatedBuilder(
        animation: _c,
        builder: (_, __) {
          final t1 = _c.value;
          final t2 = (_c.value + 0.5) % 1.0;
          return Stack(
            fit: StackFit.expand,
            children: [_wave(t1, 0.35), _wave(t2, 0.25)],
          );
        },
      ),
    );
  }
}
