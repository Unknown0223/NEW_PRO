import 'package:flutter/material.dart';

import '../../../core/theme/generated/salec_tokens.dart';
import '../../../core/theme/tezyuk_colors.dart';
import '../shared/tezyuk_expeditor_chrome.dart';

/// Stitch mijoz kartasi — 1.Vizit  2.Foto  3.Status/To'lov
class TezyukClientSteps extends StatelessWidget {
  final int activeIndex;

  const TezyukClientSteps({super.key, required this.activeIndex});

  List<String> get _labels => [
        expeditorLabel('Визит', 'Vizit'),
        expeditorLabel('Фото', 'Foto'),
        expeditorLabel('Статус/Оплата', 'Status/To\'lov'),
      ];

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(8, 0, 8, 10),
      child: Row(
        children: [
          for (var i = 0; i < _labels.length; i++)
            Expanded(
              child: _StepDot(
                index: i + 1,
                label: _labels[i],
                active: i == activeIndex,
                done: i < activeIndex,
              ),
            ),
        ],
      ),
    );
  }
}

class _StepDot extends StatelessWidget {
  final int index;
  final String label;
  final bool active;
  final bool done;

  const _StepDot({
    required this.index,
    required this.label,
    required this.active,
    required this.done,
  });

  @override
  Widget build(BuildContext context) {
    const accent = SalecTokens.roleTezyukCover;
    final accented = active || done;
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: 28,
          height: 28,
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: active ? accent : TezyukColors.surfaceBright,
            shape: BoxShape.circle,
            border: Border.all(
              color: accented ? accent : TezyukColors.surfaceContainerHigh,
            ),
          ),
          child: done && !active
              ? const Icon(Icons.check, size: 15, color: accent)
              : Text(
                  '$index',
                  style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w800,
                    color: active
                        ? SalecTokens.actionOnPrimary
                        : TezyukColors.onSurfaceVariant,
                  ),
                ),
        ),
        const SizedBox(height: 4),
        Text(
          label,
          textAlign: TextAlign.center,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: TextStyle(
            fontSize: 10,
            fontWeight: active ? FontWeight.w700 : FontWeight.w500,
            color: active ? accent : TezyukColors.onSurfaceVariant,
          ),
        ),
      ],
    );
  }
}
