import 'package:flutter/material.dart';

import '../../agent/orders/order_create_models.dart' show formatMoneySpaced;
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';
import 'tezyuk_visits_chrome.dart';

/// Qulflangan kartochka — `bg-surface-container-low border-dashed border-outline`.
class TzLockableCard extends StatelessWidget {
  final bool locked;
  final Widget child;

  const TzLockableCard({super.key, required this.locked, required this.child});

  @override
  Widget build(BuildContext context) {
    const pad = EdgeInsets.all(TzSpace.lg);
    if (!locked) {
      return Container(padding: pad, decoration: tzCard(), child: child);
    }
    return CustomPaint(
      foregroundPainter: const _DashedRRectPainter(),
      child: Container(
        padding: pad,
        decoration: BoxDecoration(
          color: TzColors.surfaceLow,
          borderRadius: BorderRadius.circular(TzRadius.lg),
        ),
        child: child,
      ),
    );
  }
}

class _DashedRRectPainter extends CustomPainter {
  const _DashedRRectPainter();

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = TzColors.outline
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1;
    final rrect = RRect.fromRectAndRadius(
      Offset.zero & size,
      const Radius.circular(TzRadius.lg),
    ).deflate(0.5);
    final path = Path()..addRRect(rrect);
    for (final metric in path.computeMetrics()) {
      var d = 0.0;
      while (d < metric.length) {
        canvas.drawPath(metric.extractPath(d, d + 4), paint);
        d += 7;
      }
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

/// «Umumiy balans» + tezkor aloqa + tashrif seansi.
class TzClientSessionCard extends StatelessWidget {
  final double balance;
  final VoidCallback onCall;
  final VoidCallback onLocation;
  final bool readOnly;
  final bool started;
  final bool starting;
  final String elapsed;
  final VoidCallback onStart;

  const TzClientSessionCard({
    super.key,
    required this.balance,
    required this.onCall,
    required this.onLocation,
    required this.readOnly,
    required this.started,
    required this.starting,
    required this.elapsed,
    required this.onStart,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(TzSpace.lg),
      decoration: tzCard(),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      expeditorLabel('Общий баланс', 'Umumiy balans'),
                      style: TzText.labelMd
                          .copyWith(color: TzColors.onSurfaceVariant),
                    ),
                    FittedBox(
                      fit: BoxFit.scaleDown,
                      alignment: Alignment.centerLeft,
                      child: Text(
                        '${formatMoneySpaced(balance)} ${expeditorLabel('сум', 'so\'m')}',
                        style: TzText.headlineLg.copyWith(
                          color: balance < 0 ? TzColors.error : TzColors.onSurface,
                          fontFeatures: const [FontFeature.tabularFigures()],
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              TzIconBox(
                icon: Icons.call_outlined,
                tone: TzIconBoxTone.tonal,
                iconColor: TzColors.primary,
                iconSize: 20,
                tooltip: expeditorLabel('Позвонить', 'Qo\'ng\'iroq qilish'),
                onTap: onCall,
              ),
              const SizedBox(width: TzSpace.sm),
              TzIconBox(
                icon: Icons.location_on_outlined,
                tone: TzIconBoxTone.tonal,
                iconColor: TzColors.primary,
                iconSize: 20,
                tooltip: expeditorLabel('Карта', 'Xarita'),
                onTap: onLocation,
              ),
            ],
          ),
          if (!readOnly) ...[
            const SizedBox(height: TzSpace.md),
            if (started) _activeSession() else _startButton(),
          ],
        ],
      ),
    );
  }

  Widget _startButton() => TzActionButton(
        label: starting
            ? expeditorLabel('Начинаем…', 'Boshlanmoqda…')
            : expeditorLabel(
                'Начать визит (GPS + Таймер)',
                'Tashrifni boshlash (GPS + Taymer)',
              ),
        icon: Icons.play_circle_outline,
        minHeight: 48,
        onTap: starting ? null : onStart,
      );

  Widget _activeSession() => Container(
        padding: const EdgeInsets.all(TzSpace.md),
        decoration: BoxDecoration(
          color: TzColors.successContainer,
          borderRadius: BorderRadius.circular(TzRadius.md),
          border: Border.all(color: TzColors.success),
        ),
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    expeditorLabel('Время сеанса', 'Seans vaqti'),
                    style: TzText.labelSm
                        .copyWith(color: TzColors.onSuccessContainer),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    elapsed,
                    style: TzText.displayLg.copyWith(
                      fontFamily: TzFonts.mono,
                      height: 1,
                      color: TzColors.onSuccessContainer,
                      fontFeatures: const [FontFeature.tabularFigures()],
                    ),
                  ),
                ],
              ),
            ),
            TzStatusPill(
              text: expeditorLabel('Активен', 'Faol'),
              icon: Icons.timer_outlined,
              background: TzColors.success,
              foreground: Colors.white,
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
            ),
          ],
        ),
      );
}

/// Pastki «Vizitni yakunlash» paneli.
class TzVisitFinishBar extends StatelessWidget {
  final bool started;
  final VoidCallback onFinish;
  final VoidCallback onCancel;

  const TzVisitFinishBar({
    super.key,
    required this.started,
    required this.onFinish,
    required this.onCancel,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: TzSpace.page,
        vertical: TzSpace.md,
      ),
      decoration: const BoxDecoration(
        color: TzColors.surfaceLowest,
        border: Border(top: BorderSide(color: TzColors.outlineVariant)),
      ),
      child: SafeArea(
        top: false,
        child: Row(
          children: [
            if (started) ...[
              TzIconBox(
                icon: Icons.close,
                tone: TzIconBoxTone.tonal,
                iconColor: TzColors.onSurfaceVariant,
                tooltip: expeditorLabel('Отменить визит', 'Tashrifni bekor qilish'),
                onTap: onCancel,
              ),
              const SizedBox(width: TzSpace.sm),
            ],
            Expanded(
              child: TzActionButton(
                label: expeditorLabel('Завершить визит', 'Vizitni yakunlash'),
                icon: Icons.check_circle_outline,
                minHeight: 48,
                onTap: started ? onFinish : null,
                background:
                    started ? TzColors.success : TzColors.surfaceContainer,
                foreground: started ? Colors.white : TzColors.onSurfaceVariant,
                border: started
                    ? BorderSide.none
                    : const BorderSide(color: TzColors.outlineVariant),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
