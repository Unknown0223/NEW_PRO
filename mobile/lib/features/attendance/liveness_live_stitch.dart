import 'package:flutter/material.dart';

import '../expeditor/shared/tezyuk_expeditor_chrome.dart';
import '../expeditor/shared/tezyuk_stitch.dart';
import 'attendance_hub_chrome.dart';
import 'attendance_stitch_scanner.dart';

/// Stitch `otmetka_kamerasi` qobig'i — jonli kamera mantiqi o'zgarmaydi.
class LivenessStitchScaffold extends StatelessWidget {
  const LivenessStitchScaffold({
    super.key,
    required this.done,
    required this.total,
    required this.body,
    this.rail,
    this.instruction,
    this.actions = const [],
  });

  final int done;
  final int total;
  final Widget body;
  final Widget? rail;
  final Widget? instruction;
  final List<Widget> actions;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: TzColors.background,
      appBar: StitchAttendanceAppBar(
        title: expeditorLabel('Камера отметки', 'Otmetka kamerasi'),
        subtitle: expeditorLabel(
          'Движения $done/$total',
          'Harakatlar $done/$total',
        ),
        toolbarHeight: 68,
      ),
      body: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(
            TzSpace.page,
            TzSpace.lg,
            TzSpace.page,
            TzSpace.section,
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                decoration: tzCard().copyWith(
                  border: Border.all(color: TzColors.outlineVariant),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.face, size: 18, color: TzColors.primary),
                    const SizedBox(width: TzSpace.sm),
                    Expanded(
                      child: Text(
                        expeditorLabel('Назначенный способ:', 'Belgilangan usul:'),
                        style: TzText.bodySm.copyWith(
                          color: TzColors.onSurfaceVariant,
                        ),
                      ),
                    ),
                    Text(
                      expeditorLabel('Face ID + Фото', 'Face ID + Foto'),
                      style: TzText.labelMd.copyWith(color: TzColors.primary),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: TzSpace.lg),
              Expanded(
                child: Container(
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
                  clipBehavior: Clip.antiAlias,
                  child: Stack(
                    children: [
                      Padding(
                        padding: const EdgeInsets.all(TzSpace.md),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            Row(
                              children: [
                                tzGlassPill(
                                  dot: TzColors.success,
                                  child: Text(
                                    expeditorLabel(
                                      'Фронтальная камера',
                                      'Old kamera',
                                    ),
                                    style: TzText.monoSm.copyWith(
                                      color: TzColors.onPrimary,
                                    ),
                                  ),
                                ),
                                const Spacer(),
                                Text(
                                  '$done/$total',
                                  style: TzText.monoSm.copyWith(
                                    color: TzColors.onPrimary
                                        .withValues(alpha: 0.7),
                                  ),
                                ),
                              ],
                            ),
                            if (rail != null) ...[
                              const SizedBox(height: TzSpace.sm),
                              rail!,
                            ],
                            const SizedBox(height: TzSpace.sm),
                            Expanded(child: body),
                            if (instruction != null) ...[
                              const SizedBox(height: TzSpace.sm),
                              instruction!,
                            ],
                          ],
                        ),
                      ),
                      ...tzViewfinderBrackets(),
                    ],
                  ),
                ),
              ),
              for (final a in actions) ...[
                const SizedBox(height: TzSpace.sm),
                a,
              ],
            ],
          ),
        ),
      ),
    );
  }
}

/// Stitch katta asosiy tugma (`min-h-14 rounded-lg`).
Widget tzLivenessAction({
  required IconData icon,
  required String label,
  required VoidCallback? onPressed,
  bool outlined = false,
}) {
  final shape = RoundedRectangleBorder(
    borderRadius: BorderRadius.circular(TzRadius.lg),
  );
  if (outlined) {
    return OutlinedButton.icon(
      onPressed: onPressed,
      style: OutlinedButton.styleFrom(
        minimumSize: const Size.fromHeight(48),
        foregroundColor: TzColors.primary,
        side: const BorderSide(color: TzColors.outlineVariant),
        textStyle: TzText.labelLg,
        shape: shape,
      ),
      icon: Icon(icon, size: 22),
      label: Text(label),
    );
  }
  return FilledButton.icon(
    onPressed: onPressed,
    style: FilledButton.styleFrom(
      minimumSize: const Size.fromHeight(56),
      backgroundColor: TzColors.primary,
      foregroundColor: TzColors.onPrimary,
      textStyle: TzText.labelLg,
      shape: shape,
    ),
    icon: Icon(icon, size: 24),
    label: Text(label),
  );
}
