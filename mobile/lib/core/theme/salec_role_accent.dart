import 'package:flutter/material.dart';

import 'generated/salec_tokens.dart';

/// Role / cover accents — never used as the global action primary.
enum SalecRoleAccent {
  agent,
  cashier,
  supervisor,
  expeditor,
  tezyukCover,
  attendance;

  Color get color {
    switch (this) {
      case SalecRoleAccent.agent:
        return SalecTokens.roleAgent;
      case SalecRoleAccent.cashier:
        return SalecTokens.roleCashier;
      case SalecRoleAccent.supervisor:
        return SalecTokens.roleSupervisor;
      case SalecRoleAccent.expeditor:
        return SalecTokens.roleExpeditor;
      case SalecRoleAccent.tezyukCover:
        return SalecTokens.roleTezyukCover;
      case SalecRoleAccent.attendance:
        // Attendance chrome reuses agent/action family until a dedicated token exists.
        return SalecTokens.roleAgent;
    }
  }

  static SalecRoleAccent fromRoleKey(String? role) {
    switch ((role ?? '').trim().toLowerCase()) {
      case 'agent':
        return SalecRoleAccent.agent;
      case 'cashier':
      case 'operator':
        return SalecRoleAccent.cashier;
      case 'supervisor':
        return SalecRoleAccent.supervisor;
      case 'expeditor':
      case 'dastavchik':
        return SalecRoleAccent.expeditor;
      case 'tezyuk':
      case 'cover':
        return SalecRoleAccent.tezyukCover;
      case 'attendance':
        return SalecRoleAccent.attendance;
      default:
        return SalecRoleAccent.agent;
    }
  }
}

@immutable
class SalecThemeExtension extends ThemeExtension<SalecThemeExtension> {
  const SalecThemeExtension({
    required this.roleAccent,
    required this.roleKey,
  });

  final Color roleAccent;
  final SalecRoleAccent roleKey;

  @override
  SalecThemeExtension copyWith({
    Color? roleAccent,
    SalecRoleAccent? roleKey,
  }) {
    return SalecThemeExtension(
      roleAccent: roleAccent ?? this.roleAccent,
      roleKey: roleKey ?? this.roleKey,
    );
  }

  @override
  SalecThemeExtension lerp(ThemeExtension<SalecThemeExtension>? other, double t) {
    if (other is! SalecThemeExtension) return this;
    return SalecThemeExtension(
      roleAccent: Color.lerp(roleAccent, other.roleAccent, t) ?? roleAccent,
      roleKey: t < 0.5 ? roleKey : other.roleKey,
    );
  }
}

/// Brand/cover accent from theme — never [SalecTokens.actionPrimary].
Color salecRoleAccentOf(
  BuildContext context, {
  Color fallback = SalecTokens.roleTezyukCover,
}) =>
    Theme.of(context).extension<SalecThemeExtension>()?.roleAccent ?? fallback;
