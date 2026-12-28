import 'package:flutter/material.dart';

import 'salec_role_accent.dart';
import 'salec_theme.dart';

/// Agent / Sales Arena theme entry — delegates to [SalecTheme] (Stage 4).
class AppTheme {
  AppTheme._();

  static ThemeData get lightTheme => SalecTheme.light(role: SalecRoleAccent.agent);

  static ThemeData get darkTheme => SalecTheme.dark(role: SalecRoleAccent.agent);

  static ThemeData roleTheme(String role) {
    return SalecTheme.light(role: SalecRoleAccent.fromRoleKey(role));
  }

  static ThemeData darkRoleTheme(String role) {
    return SalecTheme.dark(role: SalecRoleAccent.fromRoleKey(role));
  }

  static Color roleAccent(String role) {
    return SalecRoleAccent.fromRoleKey(role).color;
  }
}
