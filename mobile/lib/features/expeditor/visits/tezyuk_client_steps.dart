import 'package:flutter/material.dart';

import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';

/// Stitch `flowStepper` — 1. Vizit › 2. Foto otchot › 3. Status/To'lov.
class TezyukClientSteps extends StatelessWidget {
  /// Erishilgan oxirgi qadam (0..2).
  final int activeIndex;

  const TezyukClientSteps({super.key, required this.activeIndex});

  List<String> get _labels => [
        expeditorLabel('1. Визит', '1. Tashrif'),
        expeditorLabel('2. Фотоотчёт', '2. Foto otchot'),
        expeditorLabel('3. Статус/Оплата', '3. Holat/To\'lov'),
      ];

  @override
  Widget build(BuildContext context) {
    final labels = _labels;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color: TzColors.surfaceLow,
        borderRadius: BorderRadius.circular(TzRadius.lg),
        border: Border.all(color: TzColors.outlineVariant),
      ),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          for (var i = 0; i < labels.length; i++) ...[
            if (i > 0)
              const Padding(
                padding: EdgeInsets.symmetric(horizontal: 4),
                child: Icon(
                  Icons.chevron_right,
                  size: 16,
                  color: TzColors.onSurfaceVariant,
                ),
              ),
            Flexible(child: _step(labels[i], i <= activeIndex)),
          ],
        ],
      ),
    );
  }

  Widget _step(String label, bool reached) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: 10,
          height: 10,
          decoration: BoxDecoration(
            color: reached ? TzColors.primary : TzColors.outline,
            shape: BoxShape.circle,
          ),
        ),
        const SizedBox(width: 6),
        Flexible(
          child: Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TzText.labelSm.copyWith(
              color: reached ? TzColors.onSurface : TzColors.onSurfaceVariant,
            ),
          ),
        ),
      ],
    );
  }
}
