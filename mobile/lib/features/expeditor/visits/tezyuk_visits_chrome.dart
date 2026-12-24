import 'package:flutter/material.dart';

import '../shared/tezyuk_stitch.dart';

final TextStyle tzHeaderTitle =
    TzText.titleLg.copyWith(fontFamily: TzFonts.display, height: 1.15);

enum TzIconBoxTone { outlined, filled, tonal }

/// Stitch `button-icon` — 44×44, radius md.
class TzIconBox extends StatelessWidget {
  final IconData icon;
  final VoidCallback? onTap;
  final TzIconBoxTone tone;
  final Color? iconColor;
  final double iconSize;
  final String? tooltip;
  final String? badge;

  const TzIconBox({
    super.key,
    required this.icon,
    this.onTap,
    this.tone = TzIconBoxTone.outlined,
    this.iconColor,
    this.iconSize = 22,
    this.tooltip,
    this.badge,
  });

  @override
  Widget build(BuildContext context) {
    final filled = tone == TzIconBoxTone.filled;
    final bg = switch (tone) {
      TzIconBoxTone.filled => TzColors.primary,
      TzIconBoxTone.tonal => TzColors.surfaceLow,
      TzIconBoxTone.outlined => TzColors.surfaceLowest,
    };
    final fg = iconColor ?? (filled ? TzColors.onPrimary : TzColors.onSurface);
    final box = Material(
      color: bg,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(TzRadius.md),
        side: filled
            ? BorderSide.none
            : const BorderSide(color: TzColors.outlineVariant),
      ),
      child: InkWell(
        onTap: onTap,
        customBorder: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(TzRadius.md),
        ),
        child: SizedBox(
          width: 44,
          height: 44,
          child: Icon(icon, size: iconSize, color: fg),
        ),
      ),
    );
    final withBadge = badge == null
        ? box
        : Stack(
            clipBehavior: Clip.none,
            children: [
              box,
              Positioned(
                top: -4,
                right: -4,
                child: Container(
                  constraints:
                      const BoxConstraints(minWidth: 20, minHeight: 20),
                  padding: const EdgeInsets.symmetric(horizontal: 4),
                  alignment: Alignment.center,
                  decoration: tzPill(TzColors.secondary),
                  child: Text(
                    badge!,
                    style: TzText.labelSm.copyWith(
                      color: TzColors.onSecondary,
                      fontFeatures: const [FontFeature.tabularFigures()],
                    ),
                  ),
                ),
              ),
            ],
          );
    return tooltip == null
        ? withBadge
        : Tooltip(message: tooltip!, child: withBadge);
  }
}

/// Holat nishoni — `rounded-full px-2.5 py-0.5 label-sm`.
class TzStatusPill extends StatelessWidget {
  final String text;
  final Color background;
  final Color foreground;
  final IconData? icon;
  final EdgeInsetsGeometry padding;

  const TzStatusPill({
    super.key,
    required this.text,
    required this.background,
    required this.foreground,
    this.icon,
    this.padding = const EdgeInsets.symmetric(horizontal: 10, vertical: 2),
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: padding,
      decoration: tzPill(background),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (icon != null) ...[
            Icon(icon, size: 14, color: foreground),
            const SizedBox(width: 4),
          ],
          Flexible(
            child: Text(
              text,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TzText.labelSm.copyWith(color: foreground),
            ),
          ),
        ],
      ),
    );
  }
}

/// Stitch sticky header — `px-page-margin py-3 border-b`.
class TzPageHeader extends StatelessWidget implements PreferredSizeWidget {
  final Widget leading;
  final Widget? thumb;
  final String title;
  final Widget? subtitle;
  final Widget? trailing;

  const TzPageHeader({
    super.key,
    required this.leading,
    required this.title,
    this.thumb,
    this.subtitle,
    this.trailing,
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
              if (thumb != null) ...[
                thumb!,
                const SizedBox(width: TzSpace.md),
              ],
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
                    if (subtitle != null) subtitle!,
                  ],
                ),
              ),
              if (trailing != null) ...[
                const SizedBox(width: TzSpace.sm),
                trailing!,
              ],
            ],
          ),
        ),
      ),
    );
  }
}

Text tzHeaderSubtitle(String text) => Text(
      text,
      maxLines: 1,
      overflow: TextOverflow.ellipsis,
      style: TzText.labelSm.copyWith(color: TzColors.onSurfaceVariant),
    );

/// Kartochka ichidagi asosiy tugma (`min-h-11 rounded-md label-lg`).
class TzActionButton extends StatelessWidget {
  final String label;
  final IconData? icon;
  final VoidCallback? onTap;
  final Color background;
  final Color foreground;
  final BorderSide border;
  final double minHeight;
  final TextStyle? textStyle;

  const TzActionButton({
    super.key,
    required this.label,
    this.icon,
    this.onTap,
    this.background = TzColors.primary,
    this.foreground = TzColors.onPrimary,
    this.border = BorderSide.none,
    this.minHeight = 44,
    this.textStyle,
  });

  @override
  Widget build(BuildContext context) {
    final shape = RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(TzRadius.md),
      side: border,
    );
    return Material(
      color: background,
      shape: shape,
      child: InkWell(
        onTap: onTap,
        customBorder: shape,
        child: ConstrainedBox(
          constraints: BoxConstraints(minHeight: minHeight),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                if (icon != null) ...[
                  Icon(icon, size: 18, color: foreground),
                  const SizedBox(width: TzSpace.sm),
                ],
                Flexible(
                  child: Text(
                    label,
                    textAlign: TextAlign.center,
                    style: (textStyle ?? TzText.labelLg)
                        .copyWith(color: foreground),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
