/// Stage 4 — Flutter role / theme migration tracking (strangler).
library;

const flutterShellMigrated = <String>[
  'SalecTheme + SalecTokens action primary',
  'SalecRoleAccent / SalecThemeExtension',
  'SalecButton / Field / StatusBadge / StateView',
  'AppTheme → SalecTheme (Agent / Sales Arena)',
  'AppColors.primary → SalecTokens.actionPrimary',
  'Tezyuk cover accent ≠ ColorScheme.primary (actions use actionPrimary)',
  'Golden infra: SalecButton',
  'Tezyuk surfaces/outlineVariant → SalecTokens',
  'Tezyuk primaryContainer + outline → softPrimaryMax / textSecondary',
  'Tezyuk share screens FilledButton → SalecButton',
  'Tezyuk payments screen action → SalecButton',
];

const flutterRoleMigrationOrder = <String>[
  'agent',
  'cashier',
  'supervisor',
  'expeditor/tezyuk',
  'attendance',
  'cover',
];

const flutterRoleMigrationStatus = <String, String>{
  'agent': 'migrated-theme',
  'cashier': 'migrated-theme (session role → SalecTheme + home accent)',
  'supervisor': 'migrated-theme (home/menu accent via SalecThemeExtension)',
  'expeditor/tezyuk':
      'partial-theme (surfaces+primaryContainer/outline bridged; share+payments SalecButton; residual soft status + cover chrome)',
  'attendance':
      'partial-theme (hub brand ≠ action primary; Tezyuk still TezyukColors)',
  'cover': 'partial-theme (cover home FAB via SalecThemeExtension)',
};

const flutterThemeBacklog = <String>[
  // Resume — payments SalecButton done; soft status washes blocked (no tokens yet).
  'Tezyuk residual status soft containers (error/warning/success washes — no soft status tokens yet)',
  'Tezyuk residual cover-accent chrome (chips/steps/cards/spinners — not SalecButton actions)',
  'Cashier / supervisor / attendance / cover deep widget migration',
  'More goldens for StateView + migrated role screens (G-Agent…G-Attendance)',
  'Wire AppTypography scale to design-token type sizes',
  'Flutter semantics/a11y parity checks beyond token WCAG',
];

/// Stage 5 — local regression set (CI path may omit mobile until analyze path fixed).
const flutterStage5Regression = <String>[
  'test/unit/salec_theme_test.dart',
  'test/unit/salec_role_smoke_test.dart',
  'test/unit/app_theme_salec_bridge_test.dart',
  'test/unit/tezyuk_theme_test.dart',
  'test/unit/tezyuk_payments_salec_button_test.dart',
  'test/widget/salec_design_system_test.dart',
  'test/golden/salec_button_golden_test.dart',
  'test/golden/salec_state_view_golden_test.dart',
];

bool get flutterStage5RegressionReady => flutterStage5Regression.length >= 8;
