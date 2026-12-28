import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';

import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';
import 'tezyuk_return_kind.dart';
import 'tezyuk_return_tokens.dart';

class TezyukReturnHeader extends StatelessWidget implements PreferredSizeWidget {
  final String title;
  final String? subtitle;
  final String? badge;
  final Color? badgeBg;
  final Color? badgeFg;
  final Widget? trailing;

  const TezyukReturnHeader({
    super.key,
    required this.title,
    this.subtitle,
    this.badge,
    this.badgeBg,
    this.badgeFg,
    this.trailing,
  });

  @override
  Size get preferredSize => const Size.fromHeight(72);

  @override
  Widget build(BuildContext context) {
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.dark,
      child: Material(
        color: TezyukReturnTokens.background,
        child: SafeArea(
          bottom: false,
          child: Container(
            height: 72,
            padding: const EdgeInsets.symmetric(horizontal: 16),
            decoration: const BoxDecoration(
              border: Border(
                bottom: BorderSide(color: TezyukReturnTokens.outlineVariant),
              ),
            ),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.center,
              children: [
                InkWell(
                  onTap: () {
                    if (context.canPop()) {
                      context.pop();
                    } else {
                      context.go('/home');
                    }
                  },
                  borderRadius: BorderRadius.circular(12),
                  child: Container(
                    width: 44,
                    height: 44,
                    decoration: BoxDecoration(
                      color: TezyukReturnTokens.surfaceLowest,
                      borderRadius: BorderRadius.circular(12),
                      border:
                          Border.all(color: TezyukReturnTokens.outlineVariant),
                    ),
                    child: const Icon(
                      Icons.arrow_back,
                      size: 22,
                      color: TezyukReturnTokens.onSurface,
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: AnimatedSwitcher(
                    duration: const Duration(milliseconds: 240),
                    switchInCurve: Curves.easeOut,
                    switchOutCurve: Curves.easeIn,
                    layoutBuilder: (cur, prev) => Stack(
                      alignment: Alignment.centerLeft,
                      children: [
                        ...prev,
                        if (cur != null) cur,
                      ],
                    ),
                    child: Column(
                      key: ValueKey('$title-$subtitle'),
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisAlignment: MainAxisAlignment.center,
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          title,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TzText.titleLg.copyWith(
                            fontFamily: TzFonts.display,
                            fontWeight: FontWeight.w700,
                            color: TezyukReturnTokens.onSurface,
                          ),
                        ),
                        if (subtitle != null) ...[
                          const SizedBox(height: 2),
                          Text(
                            subtitle!,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TzText.labelSm.copyWith(
                              color: TezyukReturnTokens.onSurfaceVariant,
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                AnimatedSwitcher(
                  duration: const Duration(milliseconds: 240),
                  child: badge != null
                      ? Container(
                          key: ValueKey('badge-$badge'),
                          padding: const EdgeInsets.symmetric(
                            horizontal: 10,
                            vertical: 5,
                          ),
                          decoration: BoxDecoration(
                            color:
                                badgeBg ?? TezyukReturnTokens.secondaryContainer,
                            borderRadius: BorderRadius.circular(999),
                          ),
                          child: Text(
                            badge!,
                            style: TzText.labelSm.copyWith(
                              fontWeight: FontWeight.w600,
                              color: badgeFg ??
                                  TezyukReturnTokens.onSecondaryContainer,
                            ),
                          ),
                        )
                      : (trailing ?? const SizedBox.shrink()),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class TezyukReturnTypeTabs extends StatelessWidget {
  final TezyukReturnKind current;
  final ValueChanged<TezyukReturnKind>? onSelect;
  const TezyukReturnTypeTabs({
    super.key,
    required this.current,
    this.onSelect,
  });

  double _alignmentX(TezyukReturnKind kind) {
    switch (kind) {
      case TezyukReturnKind.poZakaz:
        return -1.0;
      case TezyukReturnKind.toliq:
        return 0.0;
      case TezyukReturnKind.qisman:
        return 1.0;
    }
  }

  @override
  Widget build(BuildContext context) {
    Widget tab(TezyukReturnKind kind, String label) {
      final on = kind == current;
      return Expanded(
        child: InkWell(
          borderRadius: BorderRadius.circular(8),
          onTap: on
              ? null
              : () {
                  if (onSelect != null) {
                    onSelect!(kind);
                  } else {
                    context.go(kind.route);
                  }
                },
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 9, horizontal: 8),
            child: AnimatedDefaultTextStyle(
              duration: const Duration(milliseconds: 280),
              curve: Curves.easeInOutCubic,
              style: TextStyle(
                fontWeight: FontWeight.w600,
                fontSize: 12,
                color: on
                    ? TezyukReturnTokens.primary
                    : TezyukReturnTokens.onSurfaceVariant,
              ),
              child: Text(label, textAlign: TextAlign.center),
            ),
          ),
        ),
      );
    }

    return Container(
      padding: const EdgeInsets.all(4),
      decoration: BoxDecoration(
        color: TzColors.surfaceHigh,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: TzColors.outlineVariant),
      ),
      child: Stack(
        children: [
          Positioned.fill(
            child: AnimatedAlign(
              alignment: Alignment(_alignmentX(current), 0),
              duration: const Duration(milliseconds: 340),
              curve: Curves.easeInOutCubic,
              child: FractionallySizedBox(
                widthFactor: 1 / 3,
                heightFactor: 1,
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    color: TezyukReturnTokens.surfaceLowest,
                    borderRadius: BorderRadius.circular(8),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withValues(alpha: 0.06),
                        blurRadius: 6,
                        offset: const Offset(0, 2),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
          Row(
            children: [
              tab(
                TezyukReturnKind.poZakaz,
                expeditorLabel('По заказу', 'Po zakaz'),
              ),
              tab(
                TezyukReturnKind.toliq,
                expeditorLabel('Полный возврат', 'To\'liq vozvrat'),
              ),
              tab(
                TezyukReturnKind.qisman,
                expeditorLabel('Частичный', 'Qisman'),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
