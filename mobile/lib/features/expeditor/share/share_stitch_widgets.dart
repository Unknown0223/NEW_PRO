import 'package:flutter/material.dart';

import '../../../core/navigation/pop_or_go_home.dart';
import '../shared/tezyuk_stitch.dart';

export 'share_stitch_rows.dart';

final TextStyle shareHeadlineTitle =
    TzText.titleLg.copyWith(fontFamily: TzFonts.display);

BoxDecoration shareCard({Color? color, Color? border}) => BoxDecoration(
      color: color ?? TzColors.surfaceLowest,
      borderRadius: BorderRadius.circular(TzRadius.lg),
      border: Border.all(color: border ?? TzColors.outlineVariant),
    );

({Color bg, Color fg}) shareStatusColors(String status) {
  switch (status) {
    case 'korildi':
      return (
        bg: TzColors.secondaryContainer,
        fg: TzColors.onSecondaryContainer
      );
    case 'yuk_kutilmoqda':
      return (bg: TzColors.tertiaryContainer, fg: TzColors.onTertiaryContainer);
    case 'faol':
    case 'qisman_qabul':
    case 'qabul_qilindi':
      return (bg: TzColors.successContainer, fg: TzColors.onSuccessContainer);
    case 'qaytarish_kutilmoqda':
      return (bg: TzColors.warningContainer, fg: TzColors.onWarningContainer);
    case 'rad':
      return (bg: TzColors.errorContainer, fg: TzColors.onErrorContainer);
    default:
      return (bg: TzColors.surfaceContainer, fg: TzColors.onSurfaceVariant);
  }
}

class SharePill extends StatelessWidget {
  final String text;
  final Color bg;
  final Color fg;
  final EdgeInsets padding;

  const SharePill(
    this.text, {
    super.key,
    required this.bg,
    required this.fg,
    this.padding = const EdgeInsets.symmetric(horizontal: 10, vertical: 2),
  });

  @override
  Widget build(BuildContext context) => Container(
        padding: padding,
        decoration: tzPill(bg),
        child: Text(text, style: TzText.labelSm.copyWith(color: fg)),
      );
}

class ShareHeader extends StatelessWidget implements PreferredSizeWidget {
  final String title;
  final String? subtitle;
  final Widget? trailing;
  final VoidCallback? onBack;

  const ShareHeader({
    super.key,
    required this.title,
    this.subtitle,
    this.trailing,
    this.onBack,
  });

  @override
  Size get preferredSize => const Size.fromHeight(69);

  @override
  Widget build(BuildContext context) {
    final sub = subtitle;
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
              _BackBox(onTap: onBack ?? () => popOrGoHome(context)),
              const SizedBox(width: TzSpace.md),
              Expanded(
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: shareHeadlineTitle,
                    ),
                    if (sub != null && sub.isNotEmpty)
                      Text(
                        sub,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TzText.bodySm
                            .copyWith(color: TzColors.onSurfaceVariant),
                      ),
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

class _BackBox extends StatelessWidget {
  final VoidCallback onTap;
  const _BackBox({required this.onTap});

  @override
  Widget build(BuildContext context) => Material(
        color: TzColors.surfaceLowest,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(TzRadius.md),
          side: const BorderSide(color: TzColors.outlineVariant),
        ),
        child: InkWell(
          borderRadius: BorderRadius.circular(TzRadius.md),
          onTap: onTap,
          child: const SizedBox(
            width: 44,
            height: 44,
            child: Icon(Icons.arrow_back, size: 22, color: TzColors.onSurface),
          ),
        ),
      );
}

class ShareButton extends StatelessWidget {
  final String label;
  final IconData? icon;
  final Color bg;
  final Color fg;
  final Color? border;
  final VoidCallback? onPressed;
  final double height;
  final double iconSize;
  final TextStyle? textStyle;
  final bool expanded;

  const ShareButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.icon,
    this.bg = TzColors.primary,
    this.fg = TzColors.onPrimary,
    this.border,
    this.height = 48,
    this.iconSize = 20,
    this.textStyle,
    this.expanded = false,
  });

  @override
  Widget build(BuildContext context) {
    final disabled = onPressed == null;
    final b = disabled ? TzColors.surfaceContainer : bg;
    final f = disabled ? TzColors.onSurfaceVariant : fg;
    final side = disabled ? TzColors.outlineVariant : border;
    final button = Material(
      color: b,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(TzRadius.md),
        side: side == null ? BorderSide.none : BorderSide(color: side),
      ),
      child: InkWell(
        borderRadius: BorderRadius.circular(TzRadius.md),
        onTap: onPressed,
        child: ConstrainedBox(
          constraints: BoxConstraints(minHeight: height),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: TzSpace.md),
            child: LayoutBuilder(
              builder: (context, c) {
                final text = Text(
                  label,
                  textAlign: TextAlign.center,
                  style: (textStyle ?? TzText.labelLg).copyWith(color: f),
                );
                return Row(
                  mainAxisSize: MainAxisSize.min,
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    if (icon != null) ...[
                      Icon(icon, size: iconSize, color: f),
                      const SizedBox(width: 6),
                    ],
                    if (c.hasBoundedWidth) Flexible(child: text) else text,
                  ],
                );
              },
            ),
          ),
        ),
      ),
    );
    return expanded ? SizedBox(width: double.infinity, child: button) : button;
  }
}

class ShareBottomBar extends StatelessWidget {
  final Widget child;
  const ShareBottomBar({super.key, required this.child});

  @override
  Widget build(BuildContext context) => Container(
        decoration: const BoxDecoration(
          color: TzColors.surfaceLowest,
          border: Border(top: BorderSide(color: TzColors.outlineVariant)),
        ),
        child: SafeArea(
          top: false,
          child: Padding(
            padding: const EdgeInsets.symmetric(
              horizontal: TzSpace.page,
              vertical: TzSpace.md,
            ),
            child: child,
          ),
        ),
      );
}

class ShareBanner extends StatelessWidget {
  final IconData icon;
  final String text;
  final Color bg;
  final Color fg;
  final double padding;
  final double iconSize;
  final double radius;

  const ShareBanner({
    super.key,
    required this.icon,
    required this.text,
    required this.bg,
    required this.fg,
    this.padding = TzSpace.md,
    this.iconSize = 20,
    this.radius = TzRadius.lg,
  });

  @override
  Widget build(BuildContext context) => Container(
        padding: EdgeInsets.all(padding),
        decoration: BoxDecoration(
          color: bg,
          borderRadius: BorderRadius.circular(radius),
        ),
        child: Row(
          children: [
            Icon(icon, size: iconSize, color: fg),
            const SizedBox(width: TzSpace.sm),
            Expanded(
              child: Text(text, style: TzText.bodySm.copyWith(color: fg)),
            ),
          ],
        ),
      );
}
