import 'package:flutter/material.dart';

import '../../../core/ui/client_photo_thumb.dart';
import '../shared/tezyuk_stitch.dart';

class ShareStepTitle extends StatelessWidget {
  final IconData icon;
  final String title;
  final String? subtitle;
  final bool card;

  const ShareStepTitle(
    this.icon,
    this.title, {
    super.key,
    this.subtitle,
    this.card = false,
  });

  @override
  Widget build(BuildContext context) {
    final sub = subtitle;
    final row = Row(
      children: [
        Icon(icon, size: 22, color: TzColors.primary),
        const SizedBox(width: TzSpace.sm),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(title, style: TzText.titleMd),
              if (sub != null)
                Text(
                  sub,
                  style:
                      TzText.bodySm.copyWith(color: TzColors.onSurfaceVariant),
                ),
            ],
          ),
        ),
      ],
    );
    if (!card) return row;
    return Container(
      padding: const EdgeInsets.all(TzSpace.lg),
      decoration: BoxDecoration(
        color: TzColors.surfaceLowest,
        borderRadius: BorderRadius.circular(TzRadius.lg),
        border: Border.all(color: TzColors.outlineVariant),
      ),
      child: row,
    );
  }
}

class ShareSearchField extends StatelessWidget {
  final String hint;
  final ValueChanged<String> onChanged;
  const ShareSearchField({super.key, required this.hint, required this.onChanged});

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: TzSpace.md),
        decoration: BoxDecoration(
          color: TzColors.surfaceLowest,
          borderRadius: BorderRadius.circular(TzRadius.md),
          border: Border.all(color: TzColors.outlineVariant),
        ),
        child: Row(
          children: [
            const Icon(Icons.search, size: 20, color: TzColors.onSurfaceVariant),
            const SizedBox(width: TzSpace.sm),
            Expanded(
              child: TextField(
                onChanged: onChanged,
                style: TzText.bodyMd,
                decoration: InputDecoration(
                  isDense: true,
                  filled: false,
                  hintText: hint,
                  hintStyle:
                      TzText.bodyMd.copyWith(color: TzColors.onSurfaceVariant),
                  border: InputBorder.none,
                  enabledBorder: InputBorder.none,
                  focusedBorder: InputBorder.none,
                  contentPadding: const EdgeInsets.symmetric(vertical: 10),
                ),
              ),
            ),
          ],
        ),
      );
}

class ShareSegmented extends StatelessWidget {
  final List<String> labels;
  final int index;
  final ValueChanged<int> onChanged;
  const ShareSegmented({
    super.key,
    required this.labels,
    required this.index,
    required this.onChanged,
  });

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(4),
        decoration: BoxDecoration(
          color: TzColors.surfaceContainer,
          borderRadius: BorderRadius.circular(TzRadius.md),
        ),
        child: Row(
          children: [
            for (var i = 0; i < labels.length; i++) ...[
              if (i > 0) const SizedBox(width: 4),
              Expanded(
                child: GestureDetector(
                  onTap: () => onChanged(i),
                  child: Container(
                    padding: const EdgeInsets.symmetric(vertical: 8),
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: i == index ? TzColors.surfaceLowest : null,
                      borderRadius: BorderRadius.circular(TzRadius.sm),
                    ),
                    child: Text(
                      labels[i],
                      style: TzText.labelMd.copyWith(
                        color: i == index
                            ? TzColors.primary
                            : TzColors.onSurfaceVariant,
                      ),
                    ),
                  ),
                ),
              ),
            ],
          ],
        ),
      );
}

class ShareOrderRow extends StatelessWidget {
  final String number;
  final String name;
  final String? subtitle;
  final String? photoUrl;
  final bool? checked;
  final ValueChanged<bool>? onChanged;
  final Widget? trailing;
  final bool muted;
  final Color numberColor;

  const ShareOrderRow({
    super.key,
    required this.number,
    required this.name,
    this.subtitle,
    this.photoUrl,
    this.checked,
    this.onChanged,
    this.trailing,
    this.muted = false,
    this.numberColor = TzColors.primary,
  });

  @override
  Widget build(BuildContext context) {
    final sub = subtitle;
    final cb = onChanged;
    final row = Padding(
      padding: const EdgeInsets.all(TzSpace.lg),
      child: Row(
        children: [
          if (checked != null) ...[
            SizedBox(
              width: 20,
              height: 20,
              child: Checkbox(
                value: checked,
                onChanged: cb == null ? null : (v) => cb(v ?? false),
                activeColor: TzColors.primary,
                materialTapTargetSize: MaterialTapTargetSize.shrinkWrap,
                visualDensity: VisualDensity.compact,
              ),
            ),
            const SizedBox(width: TzSpace.sm),
          ],
          Container(
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(TzRadius.md),
              border: Border.all(color: TzColors.outlineVariant),
            ),
            child: ClientPhotoThumb(
              source: photoUrl,
              size: 44,
              radius: TzRadius.md,
            ),
          ),
          const SizedBox(width: TzSpace.sm),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  number,
                  style: TzText.monoSm.copyWith(color: numberColor),
                ),
                const SizedBox(height: 2),
                Text(
                  name,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TzText.titleMd.copyWith(
                    color: muted ? TzColors.onSurfaceVariant : TzColors.onSurface,
                  ),
                ),
                if (sub != null && sub.isNotEmpty)
                  Text(
                    sub,
                    style:
                        TzText.bodySm.copyWith(color: TzColors.onSurfaceVariant),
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
    );
    return Material(
      color: muted ? TzColors.surfaceLow : TzColors.surfaceLowest,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(TzRadius.lg),
        side: BorderSide(
          color: muted ? TzColors.outline : TzColors.outlineVariant,
        ),
      ),
      clipBehavior: Clip.antiAlias,
      child: cb == null
          ? row
          : InkWell(onTap: () => cb(!(checked ?? false)), child: row),
    );
  }
}

Widget shareAmount(String text) => Text(
      text,
      style: TzText.monoMd,
    );
