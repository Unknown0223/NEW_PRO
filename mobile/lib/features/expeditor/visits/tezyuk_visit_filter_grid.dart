import 'package:flutter/material.dart';

import '../shared/tezyuk_stitch.dart';

class TzVisitFilterOption {
  final String label;
  final IconData icon;
  final Color iconColor;
  final int count;

  const TzVisitFilterOption({
    required this.label,
    required this.icon,
    required this.iconColor,
    required this.count,
  });
}

/// Stitch «Tashrif filtrlari» — `grid grid-cols-3 gap-2`.
class TzVisitFilterGrid extends StatelessWidget {
  final List<TzVisitFilterOption> options;
  final int selectedIndex;
  final ValueChanged<int> onSelected;

  const TzVisitFilterGrid({
    super.key,
    required this.options,
    required this.selectedIndex,
    required this.onSelected,
  });

  @override
  Widget build(BuildContext context) {
    const cols = 3;
    final rows = <Widget>[];
    for (var start = 0; start < options.length; start += cols) {
      if (start > 0) rows.add(const SizedBox(height: TzSpace.sm));
      rows.add(
        Row(
          children: [
            for (var c = 0; c < cols; c++) ...[
              if (c > 0) const SizedBox(width: TzSpace.sm),
              Expanded(
                child: start + c < options.length
                    ? _chip(start + c)
                    : const SizedBox.shrink(),
              ),
            ],
          ],
        ),
      );
    }
    return Column(mainAxisSize: MainAxisSize.min, children: rows);
  }

  Widget _chip(int i) {
    final o = options[i];
    final sel = i == selectedIndex;
    final shape = RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(TzRadius.md),
      side: sel
          ? BorderSide.none
          : const BorderSide(color: TzColors.outlineVariant),
    );
    final fg = sel ? TzColors.onPrimary : TzColors.onSurface;
    return Material(
      color: sel ? TzColors.primary : TzColors.surfaceLowest,
      shape: shape,
      elevation: sel ? 1 : 0,
      shadowColor: const Color(0x14000000),
      child: InkWell(
        onTap: () => onSelected(i),
        customBorder: shape,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
          child: Row(
            children: [
              Icon(o.icon, size: 15, color: sel ? fg : o.iconColor),
              const SizedBox(width: 4),
              Expanded(
                child: Text(
                  o.label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TzText.labelSm.copyWith(color: fg),
                ),
              ),
              const SizedBox(width: 4),
              Text(
                '${o.count}',
                style: TzText.monoSm.copyWith(
                  color: sel
                      ? TzColors.onPrimary.withValues(alpha: 0.9)
                      : TzColors.onSurfaceVariant,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
