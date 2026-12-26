import 'package:flutter/material.dart';

import '../../../core/format/money_display.dart';
import '../../../core/navigation/pop_or_go_home.dart';
import '../expeditor_status_labels.dart';
import '../home/tezyuk_home_header.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';

export 'tezyuk_pay_form.dart';

String tzSom(double v) =>
    '${formatMoneySpaced(v)} ${expeditorLabel('сум', 'so\'m')}';

String tzSomUnit() => expeditorLabel('сум', 'so\'m');

String expeditorPayMethodLabel(String? type, {String? fallback}) {
  switch ((type ?? '').trim().toLowerCase()) {
    case 'cash':
    case 'naqd':
      return expeditorLabel('Наличные', 'Naqd');
    case 'card':
      return expeditorLabel('Карта', 'Karta');
    case 'terminal':
      return expeditorLabel('Терминал', 'Terminal');
    case 'transfer':
    case 'bank':
      return expeditorLabel('Перечисление', 'O\'tkazma');
    case 'qr':
    case 'click':
    case 'payme':
      return 'QR';
    case 'debt':
      return expeditorLabel('В долг', 'Qarzga');
    default:
      final f = fallback?.trim();
      if (f != null && f.isNotEmpty) return f;
      return (type == null || type.isEmpty)
          ? expeditorLabel('Наличные', 'Naqd')
          : type;
  }
}

bool expeditorPayIsCash(String? type) {
  final t = (type ?? '').trim().toLowerCase();
  return t.isEmpty || t == 'cash' || t == 'naqd';
}

(String, Color, Color) expeditorPayStatusStyle(String status) {
  final s = status.trim().toLowerCase();
  final label = expeditorPaymentWorkflowLabel(s);
  switch (s) {
    case 'pending_confirmation':
      return (label, TzColors.warningContainer, TzColors.onWarningContainer);
    case 'rejected':
      return (label, TzColors.errorContainer, TzColors.onErrorContainer);
    case 'deleted':
      return (label, TzColors.surfaceContainer, TzColors.onSurfaceVariant);
    default:
      return (
        expeditorPaymentWorkflowLabel('confirmed'),
        TzColors.successContainer,
        TzColors.onSuccessContainer,
      );
  }
}

PreferredSizeWidget tzPayAppBar({
  required Widget leading,
  required String title,
  Widget? subtitle,
  List<Widget> actions = const [],
}) {
  return AppBar(
    automaticallyImplyLeading: false,
    toolbarHeight: 68,
    titleSpacing: TzSpace.page,
    backgroundColor: TzColors.background,
    surfaceTintColor: Colors.transparent,
    elevation: 0,
    scrolledUnderElevation: 0,
    shape: const Border(bottom: BorderSide(color: TzColors.outlineVariant)),
    title: Row(
      children: [
        leading,
        const SizedBox(width: TzSpace.md),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                title,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TzText.titleLg.copyWith(
                  fontFamily: TzFonts.display,
                  height: 1.25,
                ),
              ),
              if (subtitle != null) ...[
                const SizedBox(height: 2),
                subtitle,
              ],
            ],
          ),
        ),
        for (final a in actions) ...[
          const SizedBox(width: TzSpace.sm),
          a,
        ],
      ],
    ),
    actions: const [SizedBox(width: TzSpace.page)],
  );
}

class TzBackSquare extends StatelessWidget {
  final VoidCallback? onTap;
  const TzBackSquare({super.key, this.onTap});

  @override
  Widget build(BuildContext context) => TezyukSquareButton(
        tooltip: expeditorLabel('Назад', 'Orqaga'),
        icon: Icons.arrow_back,
        onTap: onTap ?? () => popOrGoHome(context),
      );
}

class TzPill extends StatelessWidget {
  final String label;
  final Color background;
  final Color foreground;
  final IconData? icon;
  final bool mono;
  const TzPill({
    super.key,
    required this.label,
    required this.background,
    required this.foreground,
    this.icon,
    this.mono = false,
  });

  @override
  Widget build(BuildContext context) {
    final style =
        (mono ? TzText.monoSm : TzText.labelSm).copyWith(color: foreground);
    return Container(
      padding: EdgeInsets.symmetric(
        horizontal: icon == null ? 8 : 10,
        vertical: icon == null ? 2 : 4,
      ),
      decoration: tzPill(background),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (icon != null) ...[
            Icon(icon, size: 14, color: foreground),
            const SizedBox(width: 4),
          ],
          Text(label, style: style),
        ],
      ),
    );
  }
}

class TzSegmentTabs extends StatelessWidget {
  final List<String> labels;
  final int selected;
  final ValueChanged<int> onSelect;
  final bool small;
  const TzSegmentTabs({
    super.key,
    required this.labels,
    required this.selected,
    required this.onSelect,
    this.small = false,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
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
              child: Material(
                color:
                    i == selected ? TzColors.surfaceLowest : Colors.transparent,
                borderRadius: BorderRadius.circular(TzRadius.sm),
                child: InkWell(
                  borderRadius: BorderRadius.circular(TzRadius.sm),
                  onTap: () => onSelect(i),
                  child: Padding(
                    padding: EdgeInsets.symmetric(
                      vertical: 8,
                      horizontal: small ? 6 : 12,
                    ),
                    child: Text(
                      labels[i],
                      textAlign: TextAlign.center,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: (small ? TzText.labelSm : TzText.labelMd).copyWith(
                        fontWeight: FontWeight.w600,
                        color: i == selected
                            ? TzColors.primary
                            : TzColors.onSurfaceVariant,
                      ),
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
}

class TzStoreAvatar extends StatelessWidget {
  const TzStoreAvatar({super.key});

  @override
  Widget build(BuildContext context) => Container(
        width: 44,
        height: 44,
        decoration: BoxDecoration(
          color: TzColors.surfaceLow,
          borderRadius: BorderRadius.circular(TzRadius.md),
          border: Border.all(color: TzColors.outlineVariant),
        ),
        child: const Icon(
          Icons.storefront_outlined,
          size: 22,
          color: TzColors.onSurfaceVariant,
        ),
      );
}

class TzFieldLabel extends StatelessWidget {
  final String text;
  final Widget? trailing;
  const TzFieldLabel(this.text, {super.key, this.trailing});

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: 4),
        child: Row(
          children: [
            Expanded(
              child: Text(
                text,
                style:
                    TzText.labelMd.copyWith(color: TzColors.onSurfaceVariant),
              ),
            ),
            if (trailing != null) trailing!,
          ],
        ),
      );
}
