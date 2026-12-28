import 'package:flutter/material.dart';

import '../expeditor/shared/tezyuk_stitch.dart';

enum AttendanceScanState { idle, busy, ok, fail }

/// Qorong'i skaner oynasi: burchak qavslar, halqa, holat pill.
class AttendanceStitchScanner extends StatelessWidget {
  const AttendanceStitchScanner({
    super.key,
    required this.state,
    required this.topLabel,
    required this.prompt,
    required this.hint,
    required this.pill,
    this.topRight,
    this.icon,
  });

  final AttendanceScanState state;
  final String topLabel;
  final String? topRight;
  final String prompt;
  final String hint;
  final String pill;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    final ok = state == AttendanceScanState.ok;
    final fail = state == AttendanceScanState.fail;
    final ring = ok
        ? TzColors.success
        : fail
            ? TzColors.error
            : TzColors.primaryContainer.withValues(alpha: 0.85);
    final glyph = ok
        ? Icons.verified
        : fail
            ? Icons.face_retouching_off
            : (icon ?? Icons.face_retouching_natural);
    final glyphColor = ok
        ? TzColors.success
        : fail
            ? TzColors.error
            : TzColors.onPrimary.withValues(alpha: 0.9);
    final white70 = TzColors.onPrimary.withValues(alpha: 0.7);

    return Container(
      constraints: const BoxConstraints(minHeight: 400),
      decoration: BoxDecoration(
        color: TzColors.onSurface,
        borderRadius: BorderRadius.circular(TzRadius.xl),
        border: Border.all(color: TzColors.outlineVariant),
        boxShadow: const [
          BoxShadow(
            color: Color(0x33000000),
            blurRadius: 15,
            offset: Offset(0, 10),
          ),
        ],
      ),
      child: Stack(
        children: [
          ...tzViewfinderBrackets(),
          Padding(
            padding: const EdgeInsets.all(20),
            child: Column(
              children: [
                Row(
                  children: [
                    tzGlassPill(
                      dot: TzColors.success,
                      child: Text(
                        topLabel,
                        style: TzText.monoSm
                            .copyWith(color: TzColors.onPrimary),
                      ),
                    ),
                    const Spacer(),
                    if (topRight != null)
                      Text(topRight!, style: TzText.monoSm.copyWith(color: white70)),
                  ],
                ),
                const SizedBox(height: TzSpace.xl),
                Container(
                  width: 192,
                  height: 192,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: TzColors.onPrimary.withValues(alpha: 0.05),
                    border: Border.all(color: ring, width: 2),
                  ),
                  child: state == AttendanceScanState.busy
                      ? const SizedBox(
                          width: 160,
                          height: 160,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            color: TzColors.primaryContainer,
                          ),
                        )
                      : Icon(glyph, size: 84, color: glyphColor),
                ),
                const SizedBox(height: TzSpace.lg),
                Text(
                  prompt,
                  textAlign: TextAlign.center,
                  style: TzText.labelLg.copyWith(color: TzColors.onPrimary),
                ),
                if (hint.isNotEmpty) ...[
                  const SizedBox(height: TzSpace.xs),
                  Text(
                    hint,
                    textAlign: TextAlign.center,
                    style: TzText.bodySm.copyWith(color: white70),
                  ),
                ],
                const SizedBox(height: TzSpace.xl),
                Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
                  decoration: tzPill(
                    ok
                        ? TzColors.successContainer
                        : TzColors.background.withValues(alpha: 0.15),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(
                        Icons.verified_user_outlined,
                        size: 16,
                        color: ok
                            ? TzColors.onSuccessContainer
                            : TzColors.primaryContainer,
                      ),
                      const SizedBox(width: 6),
                      Flexible(
                        child: Text(
                          pill,
                          textAlign: TextAlign.center,
                          style: TzText.labelSm.copyWith(
                            color: ok
                                ? TzColors.onSuccessContainer
                                : TzColors.onPrimary,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Kamera oynasining 4 ta burchak qavsi (`border-t-2 border-l-2` …).
List<Widget> tzViewfinderBrackets() {
  const side = BorderSide(color: TzColors.primaryContainer, width: 2);
  Widget corner(Border border, {double? t, double? l, double? r, double? b}) =>
      Positioned(
        top: t,
        left: l,
        right: r,
        bottom: b,
        child: IgnorePointer(
          child: Container(
            width: 24,
            height: 24,
            decoration: BoxDecoration(border: border),
          ),
        ),
      );
  return [
    corner(const Border(top: side, left: side), t: 16, l: 16),
    corner(const Border(top: side, right: side), t: 16, r: 16),
    corner(const Border(bottom: side, left: side), b: 16, l: 16),
    corner(const Border(bottom: side, right: side), b: 16, r: 16),
  ];
}

/// Shaffof «glass» pill: `bg-surface/15` + yashil nuqta.
Widget tzGlassPill({required Widget child, Color? dot}) {
  return Container(
    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
    decoration: tzPill(TzColors.background.withValues(alpha: 0.15)),
    child: Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        if (dot != null) ...[
          Container(
            width: 8,
            height: 8,
            decoration: BoxDecoration(color: dot, shape: BoxShape.circle),
          ),
          const SizedBox(width: TzSpace.sm),
        ],
        child,
      ],
    ),
  );
}
