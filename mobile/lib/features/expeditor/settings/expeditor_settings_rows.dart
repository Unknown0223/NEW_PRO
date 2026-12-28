import 'package:flutter/material.dart';

import '../../../core/navigation/pop_or_go_home.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';

/// Stitch kontekst sarlavhasi: 44px chegarali orqaga tugmasi + `title-lg`.
class TzSettingsAppBar extends StatelessWidget implements PreferredSizeWidget {
  const TzSettingsAppBar({super.key, required this.title});

  final String title;

  @override
  Size get preferredSize => const Size.fromHeight(68);

  @override
  Widget build(BuildContext context) {
    return AppBar(
      elevation: 0,
      scrolledUnderElevation: 0,
      backgroundColor: TzColors.background,
      automaticallyImplyLeading: false,
      toolbarHeight: 68,
      titleSpacing: TzSpace.page,
      title: Row(
        children: [
          Material(
            color: TzColors.surfaceLowest,
            borderRadius: BorderRadius.circular(TzRadius.md),
            child: InkWell(
              borderRadius: BorderRadius.circular(TzRadius.md),
              onTap: () => popOrGoHome(context),
              child: Container(
                width: 44,
                height: 44,
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(TzRadius.md),
                  border: Border.all(color: TzColors.outlineVariant),
                ),
                child: const Icon(
                  Icons.arrow_back,
                  size: 22,
                  color: TzColors.onSurface,
                ),
              ),
            ),
          ),
          const SizedBox(width: TzSpace.md),
          Expanded(
            child: Text(
              title,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TzText.titleLg.copyWith(fontFamily: TzFonts.display),
            ),
          ),
        ],
      ),
      shape: const Border(
        bottom: BorderSide(color: TzColors.outlineVariant),
      ),
    );
  }
}

/// Oq kartochka, qatorlar orasida `divide-y` chiziq.
class TzSettingsGroup extends StatelessWidget {
  const TzSettingsGroup({super.key, required this.children});

  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    final rows = children;
    return Container(
      decoration: BoxDecoration(
        color: TzColors.surfaceLowest,
        borderRadius: BorderRadius.circular(TzRadius.lg),
        border: Border.all(color: TzColors.outlineVariant),
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        children: [
          for (var i = 0; i < rows.length; i++) ...[
            if (i > 0)
              const Divider(height: 1, color: TzColors.outlineVariant),
            rows[i],
          ],
        ],
      ),
    );
  }
}

/// Bitta sozlama / havola qatori (`p-gutter-lg`, ikon 22px).
class TzSettingsRow extends StatelessWidget {
  const TzSettingsRow({
    super.key,
    required this.icon,
    required this.title,
    this.subtitle,
    this.iconColor = TzColors.onSurfaceVariant,
    this.trailing,
    this.badge,
    this.onTap,
    this.titleStyle,
    this.showChevron,
  });

  final IconData icon;
  final String title;
  final String? subtitle;
  final Color iconColor;
  final Widget? trailing;
  final Widget? badge;
  final VoidCallback? onTap;
  final TextStyle? titleStyle;
  final bool? showChevron;

  @override
  Widget build(BuildContext context) {
    final chevron = showChevron ?? (onTap != null && trailing == null);
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(TzSpace.lg),
          child: Row(
            children: [
              Icon(icon, size: 22, color: iconColor),
              const SizedBox(width: TzSpace.md),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(title, style: titleStyle ?? TzText.bodyLg),
                    if (subtitle != null && subtitle!.isNotEmpty)
                      Text(
                        subtitle!,
                        style: TzText.bodySm.copyWith(
                          color: TzColors.onSurfaceVariant,
                        ),
                      ),
                  ],
                ),
              ),
              if (badge != null) ...[
                const SizedBox(width: TzSpace.sm),
                badge!,
              ],
              if (trailing != null) ...[
                const SizedBox(width: TzSpace.sm),
                trailing!,
              ],
              if (chevron) ...[
                const SizedBox(width: 6),
                const Icon(
                  Icons.chevron_right,
                  size: 20,
                  color: TzColors.outline,
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

/// Holat nishoni: `px-2.5 py-0.5 rounded-full label-sm`.
class TzStatusPill extends StatelessWidget {
  const TzStatusPill({
    super.key,
    required this.label,
    required this.background,
    required this.foreground,
  });

  final String label;
  final Color background;
  final Color foreground;

  factory TzStatusPill.onOff(bool on) => TzStatusPill(
        label: on
            ? expeditorLabel('Включено', 'Yoqilgan')
            : expeditorLabel('Выключено', 'O\'chiq'),
        background:
            on ? TzColors.successContainer : TzColors.surfaceContainer,
        foreground:
            on ? TzColors.onSuccessContainer : TzColors.onSurfaceVariant,
      );

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 2),
      decoration: tzPill(background),
      child: Text(label, style: TzText.labelSm.copyWith(color: foreground)),
    );
  }
}
