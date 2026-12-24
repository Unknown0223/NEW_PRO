import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../expeditor_providers.dart';
import '../payments/expeditor_notifications.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';

final TextStyle tzHeaderTitle = TzText.titleLg.copyWith(
  fontFamily: TzFonts.display,
  height: 1.25,
);

/// 44×44 `button-icon`: oq fon, 12px radius, hairline chegara.
class TzIconButton extends StatelessWidget {
  final IconData icon;
  final VoidCallback? onTap;
  final String? tooltip;
  final Color? iconColor;

  const TzIconButton({
    super.key,
    required this.icon,
    this.onTap,
    this.tooltip,
    this.iconColor,
  });

  @override
  Widget build(BuildContext context) {
    final btn = Material(
      color: TzColors.surfaceLowest,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(TzRadius.md),
        side: const BorderSide(color: TzColors.outlineVariant),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: SizedBox(
          width: 44,
          height: 44,
          child: Icon(icon, size: 22, color: iconColor ?? TzColors.onSurface),
        ),
      ),
    );
    return tooltip == null ? btn : Tooltip(message: tooltip!, child: btn);
  }
}

/// Stitch sticky header: chap tugma + sarlavha/ost-qator + o'ng amallar.
class TzPageHeader extends StatelessWidget implements PreferredSizeWidget {
  final Widget leading;
  final String title;
  final Widget? subtitle;
  final List<Widget> actions;

  const TzPageHeader({
    super.key,
    required this.leading,
    required this.title,
    this.subtitle,
    this.actions = const [],
  });

  @override
  Size get preferredSize => const Size.fromHeight(69);

  @override
  Widget build(BuildContext context) {
    return Material(
      color: TzColors.background,
      child: SafeArea(
        bottom: false,
        child: Container(
          height: 69,
          padding: const EdgeInsets.symmetric(horizontal: TzSpace.page),
          decoration: const BoxDecoration(
            border: Border(bottom: BorderSide(color: TzColors.outlineVariant)),
          ),
          child: Row(
            children: [
              leading,
              const SizedBox(width: TzSpace.md),
              Expanded(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: tzHeaderTitle,
                    ),
                    if (subtitle != null) ...[
                      const SizedBox(height: 2),
                      subtitle!,
                    ],
                  ],
                ),
              ),
              for (var i = 0; i < actions.length; i++) ...[
                const SizedBox(width: TzSpace.sm),
                actions[i],
              ],
            ],
          ),
        ),
      ),
    );
  }
}

/// Yashil nuqta + jonli `HH:mm:ss` (mono-md, primary).
class TzLiveClock extends StatefulWidget {
  const TzLiveClock({super.key});

  @override
  State<TzLiveClock> createState() => _TzLiveClockState();
}

class _TzLiveClockState extends State<TzLiveClock> {
  late DateTime _now = DateTime.now();
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _timer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (mounted) setState(() => _now = DateTime.now());
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    String two(int v) => v.toString().padLeft(2, '0');
    return Row(
      mainAxisSize: MainAxisSize.min,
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
          '${two(_now.hour)}:${two(_now.minute)}:${two(_now.second)}',
          style: TzText.monoMd.copyWith(color: TzColors.primary),
        ),
      ],
    );
  }
}

/// Bildirishnoma tugmasi: teal ikonka, raqamli nishon, to'lqin animatsiyasi.
class TzNotificationsButton extends ConsumerStatefulWidget {
  const TzNotificationsButton({super.key});

  @override
  ConsumerState<TzNotificationsButton> createState() =>
      _TzNotificationsButtonState();
}

class _TzNotificationsButtonState extends ConsumerState<TzNotificationsButton>
    with SingleTickerProviderStateMixin {
  late final AnimationController _wave = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 2200),
  );

  @override
  void dispose() {
    _wave.dispose();
    super.dispose();
  }

  Widget _ring(double t, double alpha) {
    final p = t % 1.0;
    return Transform.scale(
      scale: 0.95 + 0.95 * p,
      child: Container(
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: TzColors.secondary.withValues(alpha: alpha * (1 - p)),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final items = ref.watch(expeditorReturnedPaymentsProvider).maybeWhen(
          data: (list) => list,
          orElse: () => const <Map<String, dynamic>>[],
        );
    final now = DateTime.now();
    final count = items.where((m) {
      final e = DateTime.tryParse(m['expires_at']?.toString() ?? '')?.toLocal();
      return e != null && e.isAfter(now);
    }).length;
    if (count > 0 && !_wave.isAnimating) {
      _wave.repeat();
    } else if (count == 0 && _wave.isAnimating) {
      _wave.stop();
    }
    return SizedBox(
      width: 44,
      height: 44,
      child: Stack(
        clipBehavior: Clip.none,
        children: [
          if (count > 0)
            Positioned.fill(
              child: IgnorePointer(
                child: AnimatedBuilder(
                  animation: _wave,
                  builder: (_, __) => Stack(
                    fit: StackFit.expand,
                    children: [
                      _ring(_wave.value, 0.35),
                      _ring(_wave.value + 0.5, 0.25),
                    ],
                  ),
                ),
              ),
            ),
          TzIconButton(
            icon: Icons.notifications_outlined,
            iconColor: TzColors.secondary,
            tooltip: expeditorLabel('Уведомления', 'Bildirishnomalar'),
            onTap: () => showExpeditorNotificationsSheet(context),
          ),
          if (count > 0)
            Positioned(
              top: -4,
              right: -4,
              child: IgnorePointer(
                child: Container(
                  constraints: const BoxConstraints(minWidth: 20),
                  height: 20,
                  padding: const EdgeInsets.symmetric(horizontal: 4),
                  alignment: Alignment.center,
                  decoration: tzPill(TzColors.secondary),
                  child: Text(
                    count > 9 ? '9+' : '$count',
                    style: TzText.labelSm.copyWith(color: TzColors.onSecondary),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

