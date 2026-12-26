import 'package:flutter/material.dart';

import '../shared/tezyuk_stitch.dart';

/// Stitch `border-light-outline-variant` bilan oq yuza.
BoxDecoration tzOutlined({double radius = TzRadius.lg, Color? color, Color? border}) =>
    BoxDecoration(
      color: color ?? TzColors.surfaceLowest,
      borderRadius: BorderRadius.circular(radius),
      border: Border.all(color: border ?? TzColors.outlineVariant),
    );

/// Summary strip katagi: headline-md qiymat + label-sm yorliq.
class TzStatTile extends StatelessWidget {
  final String value;
  final String label;
  final Color color;
  final VoidCallback? onTap;

  const TzStatTile({
    super.key,
    required this.value,
    required this.label,
    this.color = TzColors.onSurface,
    this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return Material(
      color: TzColors.surfaceLowest,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(TzRadius.md),
        side: const BorderSide(color: TzColors.outlineVariant),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(TzSpace.md),
          child: Column(
            children: [
              Text(
                value,
                maxLines: 1,
                style: TzText.headlineMd.copyWith(
                  color: color,
                  fontFeatures: const [FontFeature.tabularFigures()],
                ),
              ),
              Text(
                label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TzText.labelSm.copyWith(color: TzColors.onSurfaceVariant),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// 3 ustunli summary strip (gap 8).
class TzStatStrip extends StatelessWidget {
  final List<TzStatTile> tiles;
  const TzStatStrip({super.key, required this.tiles});

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        for (var i = 0; i < tiles.length; i++) ...[
          if (i > 0) const SizedBox(width: TzSpace.sm),
          Expanded(child: tiles[i]),
        ],
      ],
    );
  }
}

/// Holat nishoni: `px-2.5 py-0.5 rounded-full` + label-sm.
class TzBadge extends StatelessWidget {
  final String label;
  final Color background;
  final Color foreground;
  final IconData? icon;

  const TzBadge({
    super.key,
    required this.label,
    required this.background,
    required this.foreground,
    this.icon,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 2),
      decoration: tzPill(background),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (icon != null) ...[
            Icon(icon, size: 14, color: foreground),
            const SizedBox(width: 4),
          ],
          Text(label, style: TzText.labelSm.copyWith(color: foreground)),
        ],
      ),
    );
  }
}

/// `rounded-full` filtr chiplari (tanlangan: primary fon).
class TzPillChips extends StatelessWidget {
  final List<String> labels;
  final int selectedIndex;
  final ValueChanged<int> onSelected;

  const TzPillChips({
    super.key,
    required this.labels,
    required this.selectedIndex,
    required this.onSelected,
  });

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      padding: const EdgeInsets.only(bottom: 4),
      child: Row(
        children: [
          for (var i = 0; i < labels.length; i++) ...[
            if (i > 0) const SizedBox(width: TzSpace.sm),
            _chip(i),
          ],
        ],
      ),
    );
  }

  Widget _chip(int i) {
    final sel = i == selectedIndex;
    return Material(
      color: sel ? TzColors.primary : TzColors.surfaceLowest,
      shape: StadiumBorder(
        side: sel
            ? BorderSide.none
            : const BorderSide(color: TzColors.outlineVariant),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: () => onSelected(i),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
          child: Text(
            labels[i],
            style: TzText.labelMd.copyWith(
              color: sel ? TzColors.onPrimary : TzColors.onSurfaceVariant,
            ),
          ),
        ),
      ),
    );
  }
}

/// Kartochka ichidagi to'liq kenglikdagi amal tugmasi (min-h 44).
class TzActionButton extends StatelessWidget {
  final String label;
  final IconData? icon;
  final VoidCallback? onTap;
  final bool filled;
  final Color? foreground;
  final Color? background;
  final double minHeight;
  final TextStyle? textStyle;

  const TzActionButton({
    super.key,
    required this.label,
    this.icon,
    this.onTap,
    this.filled = true,
    this.foreground,
    this.background,
    this.minHeight = 44,
    this.textStyle,
  });

  @override
  Widget build(BuildContext context) {
    final fg = foreground ?? (filled ? TzColors.onPrimary : TzColors.primary);
    final bg = background ?? (filled ? TzColors.primary : TzColors.surfaceLow);
    return Material(
      color: bg,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(TzRadius.md),
        side: filled || background != null
            ? BorderSide.none
            : const BorderSide(color: TzColors.outlineVariant),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: ConstrainedBox(
          constraints: BoxConstraints(minHeight: minHeight),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                if (icon != null) ...[
                  Icon(icon, size: 18, color: fg),
                  const SizedBox(width: TzSpace.sm),
                ],
                Flexible(
                  child: Text(
                    label,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: (textStyle ?? TzText.labelLg).copyWith(color: fg),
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

/// Mahsulot rasmi yo'q joyda 44×44 placeholder.
class TzThumbPlaceholder extends StatelessWidget {
  final double size;
  final IconData icon;
  const TzThumbPlaceholder({
    super.key,
    this.size = 44,
    this.icon = Icons.inventory_2_outlined,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      width: size,
      height: size,
      decoration: tzOutlined(radius: TzRadius.md, color: TzColors.surfaceLow),
      child: Icon(icon, size: size * 0.45, color: TzColors.onSurfaceVariant),
    );
  }
}
