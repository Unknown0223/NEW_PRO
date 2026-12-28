import 'package:flutter/material.dart';

import '../shared/tezyuk_stitch.dart';

InputDecoration tzInputDecoration({String? hint}) => InputDecoration(
      hintText: hint,
      isDense: true,
      contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 13),
      hintStyle: TzText.bodySm.copyWith(color: TzColors.onSurfaceVariant),
    );

class TzCheckRow extends StatelessWidget {
  final String label;
  final bool value;
  final ValueChanged<bool>? onChanged;
  const TzCheckRow({
    super.key,
    required this.label,
    required this.value,
    required this.onChanged,
  });

  @override
  Widget build(BuildContext context) => InkWell(
        borderRadius: BorderRadius.circular(TzRadius.md),
        onTap: onChanged == null ? null : () => onChanged!(!value),
        child: Row(
          children: [
            Checkbox(
              value: value,
              activeColor: TzColors.primary,
              visualDensity: VisualDensity.compact,
              onChanged:
                  onChanged == null ? null : (v) => onChanged!(v ?? false),
            ),
            Text(label, style: TzText.labelMd),
          ],
        ),
      );
}

class TzMethodGrid extends StatelessWidget {
  final List<(String, String)> methods;
  final String? selected;
  final ValueChanged<String>? onSelect;
  const TzMethodGrid({
    super.key,
    required this.methods,
    required this.selected,
    required this.onSelect,
  });

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (_, c) {
        final w = (c.maxWidth - TzSpace.sm) / 2;
        return Wrap(
          spacing: TzSpace.sm,
          runSpacing: TzSpace.sm,
          children: [
            for (final (key, label) in methods)
              SizedBox(
                width: w,
                child: _MethodButton(
                  label: label,
                  active: key == selected,
                  onTap: onSelect == null ? null : () => onSelect!(key),
                ),
              ),
          ],
        );
      },
    );
  }
}

class _MethodButton extends StatelessWidget {
  final String label;
  final bool active;
  final VoidCallback? onTap;
  const _MethodButton({
    required this.label,
    required this.active,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final radius = BorderRadius.circular(TzRadius.md);
    return Material(
      color: active ? TzColors.primary : TzColors.surfaceLow,
      shape: RoundedRectangleBorder(
        borderRadius: radius,
        side: active
            ? BorderSide.none
            : const BorderSide(color: TzColors.outlineVariant),
      ),
      child: InkWell(
        borderRadius: radius,
        onTap: onTap,
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: 40),
          child: Center(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 10),
              child: Text(
                label,
                textAlign: TextAlign.center,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TzText.labelMd.copyWith(
                  color: active ? TzColors.onPrimary : TzColors.onSurface,
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class TzSummaryRow extends StatelessWidget {
  final String label;
  final String value;
  const TzSummaryRow({super.key, required this.label, required this.value});

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
        decoration: BoxDecoration(
          color: TzColors.surfaceLow,
          borderRadius: BorderRadius.circular(TzRadius.md),
          border: Border.all(color: TzColors.outlineVariant),
        ),
        child: Row(
          children: [
            Expanded(
              child: Text(
                label,
                style: TzText.bodySm.copyWith(color: TzColors.onSurfaceVariant),
              ),
            ),
            Text(value, style: TzText.monoMd.copyWith(color: TzColors.primary)),
          ],
        ),
      );
}

class TzNoticeBox extends StatelessWidget {
  final String text;
  final bool error;
  const TzNoticeBox(this.text, {super.key, this.error = false});

  @override
  Widget build(BuildContext context) {
    final fg = error ? TzColors.onErrorContainer : TzColors.onTertiaryContainer;
    return Container(
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: error ? TzColors.errorContainer : TzColors.tertiaryContainer,
        borderRadius: BorderRadius.circular(TzRadius.md),
        border: Border.all(
          color: (error ? TzColors.error : TzColors.warning)
              .withValues(alpha: 0.4),
        ),
      ),
      child: Text(text, style: TzText.bodySm.copyWith(color: fg)),
    );
  }
}

class TzEmptyBlock extends StatelessWidget {
  final IconData icon;
  final String title;
  final String? message;
  const TzEmptyBlock({
    super.key,
    required this.icon,
    required this.title,
    this.message,
  });

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(TzSpace.xl),
        decoration: tzCard(),
        child: Column(
          children: [
            Container(
              width: 48,
              height: 48,
              decoration: const BoxDecoration(
                color: TzColors.surfaceContainer,
                shape: BoxShape.circle,
              ),
              child: Icon(icon, size: 24, color: TzColors.onSurfaceVariant),
            ),
            const SizedBox(height: TzSpace.sm),
            Text(title, textAlign: TextAlign.center, style: TzText.titleMd),
            if (message != null) ...[
              const SizedBox(height: 4),
              Text(
                message!,
                textAlign: TextAlign.center,
                style: TzText.bodySm.copyWith(color: TzColors.onSurfaceVariant),
              ),
            ],
          ],
        ),
      );
}
