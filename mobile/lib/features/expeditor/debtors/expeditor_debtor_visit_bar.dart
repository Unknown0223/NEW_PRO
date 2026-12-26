import 'package:flutter/material.dart';

import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';

String debtorFormatDuration(Duration d) {
  final m = d.inMinutes.remainder(60).toString().padLeft(2, '0');
  final s = d.inSeconds.remainder(60).toString().padLeft(2, '0');
  final h = d.inHours;
  return h > 0 ? '${h.toString().padLeft(2, '0')}:$m:$s' : '$m:$s';
}

/// Pastki amallar paneli: «Tashrifni boshlash» yoki Yakunlash | Vozvrat | To'lov.
class DebtorVisitBar extends StatelessWidget {
  final bool visitStarted;
  final bool starting;
  final Duration elapsed;
  final VoidCallback onStart;
  final VoidCallback onCancel;
  final VoidCallback onFinish;
  final VoidCallback onReturn;
  final VoidCallback onPay;

  const DebtorVisitBar({
    super.key,
    required this.visitStarted,
    required this.starting,
    required this.elapsed,
    required this.onStart,
    required this.onCancel,
    required this.onFinish,
    required this.onReturn,
    required this.onPay,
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
        boxShadow: [
          BoxShadow(
            color: Color(0x14000000),
            blurRadius: 6,
            offset: Offset(0, -2),
          ),
        ],
      ),
      child: SafeArea(
        top: false,
        child: visitStarted ? _session() : _start(),
      ),
    );
  }

  Widget _start() => FilledButton(
        style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(48)),
        onPressed: starting ? null : onStart,
        child: Text(
          starting
              ? expeditorLabel('Начинаем…', 'Boshlanmoqda…')
              : expeditorLabel('Начать визит', 'Tashrifni boshlash'),
        ),
      );

  Widget _session() => Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Row(
            children: [
              Text(
                expeditorLabel('Время сеанса: ', 'Seans vaqti: '),
                style: TzText.bodySm.copyWith(color: TzColors.onSurfaceVariant),
              ),
              Text(debtorFormatDuration(elapsed), style: TzText.monoMd),
              const Spacer(),
              TextButton.icon(
                style: TextButton.styleFrom(
                  foregroundColor: TzColors.onSurfaceVariant,
                  minimumSize: const Size(0, 32),
                  padding: const EdgeInsets.symmetric(horizontal: 8),
                  textStyle: TzText.labelSm,
                ),
                onPressed: onCancel,
                icon: const Icon(Icons.close, size: 16),
                label: Text(expeditorLabel('Отменить визит', 'Bekor qilish')),
              ),
            ],
          ),
          const SizedBox(height: TzSpace.sm),
          Row(
            children: [
              Expanded(
                child: _btn(
                  label: expeditorLabel('Завершить', 'Yakunlash'),
                  bg: TzColors.surfaceLow,
                  fg: TzColors.onSurface,
                  border: true,
                  onTap: onFinish,
                ),
              ),
              const SizedBox(width: TzSpace.sm),
              Expanded(
                child: _btn(
                  label: expeditorLabel('Возврат', 'Qaytarish'),
                  icon: Icons.assignment_return_outlined,
                  bg: TzColors.warningContainer,
                  fg: TzColors.onWarningContainer,
                  onTap: onReturn,
                ),
              ),
              const SizedBox(width: TzSpace.sm),
              Expanded(
                child: _btn(
                  label: expeditorLabel('Оплата', 'To\'lov'),
                  icon: Icons.payments_outlined,
                  bg: TzColors.primary,
                  fg: TzColors.onPrimary,
                  onTap: onPay,
                ),
              ),
            ],
          ),
        ],
      );

  Widget _btn({
    required String label,
    IconData? icon,
    required Color bg,
    required Color fg,
    bool border = false,
    required VoidCallback onTap,
  }) {
    final radius = BorderRadius.circular(TzRadius.md);
    return Material(
      color: bg,
      shape: RoundedRectangleBorder(
        borderRadius: radius,
        side: border
            ? const BorderSide(color: TzColors.outlineVariant)
            : BorderSide.none,
      ),
      child: InkWell(
        borderRadius: radius,
        onTap: onTap,
        child: SizedBox(
          height: 44,
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              if (icon != null) ...[
                Icon(icon, size: 18, color: fg),
                const SizedBox(width: 6),
              ],
              Flexible(
                child: Text(
                  label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TzText.labelMd.copyWith(color: fg),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

Future<bool?> showDebtorConfirmDialog(
  BuildContext context, {
  required String title,
  required String message,
  required String confirmText,
  required Color confirmColor,
}) {
  return showDialog<bool>(
    context: context,
    barrierColor: TzColors.onSurface.withValues(alpha: 0.4),
    builder: (ctx) => Dialog(
      backgroundColor: TzColors.surfaceLowest,
      surfaceTintColor: Colors.transparent,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(TzRadius.lg),
        side: const BorderSide(color: TzColors.outlineVariant),
      ),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(20, 24, 20, 20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              title,
              textAlign: TextAlign.center,
              style: TzText.titleLg.copyWith(fontFamily: TzFonts.display),
            ),
            const SizedBox(height: TzSpace.sm),
            Text(
              message,
              textAlign: TextAlign.center,
              style: TzText.bodyMd.copyWith(color: TzColors.onSurfaceVariant),
            ),
            const SizedBox(height: 20),
            FilledButton(
              style: FilledButton.styleFrom(
                backgroundColor: confirmColor,
                minimumSize: const Size.fromHeight(48),
              ),
              onPressed: () => Navigator.pop(ctx, true),
              child: Text(confirmText),
            ),
            const SizedBox(height: TzSpace.sm),
            OutlinedButton(
              style: OutlinedButton.styleFrom(
                foregroundColor: TzColors.onSurface,
                backgroundColor: TzColors.surfaceLow,
                minimumSize: const Size.fromHeight(48),
              ),
              onPressed: () => Navigator.pop(ctx, false),
              child: Text(expeditorLabel('Закрыть', 'Yopish')),
            ),
          ],
        ),
      ),
    ),
  );
}
