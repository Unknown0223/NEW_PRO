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
  'Tezyuk soft status washes → SalecTokens.soft*',
  'Tezyuk cover-accent chrome (chips/steps/cards/spinners) → roleTezyukCover',
  'AppTypography scale → SalecTokens.type*',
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
      'migrated-theme-core (surfaces+soft status+cover chrome+share/payments SalecButton; deep widgets forever-deferred)',
  'attendance':
      'partial-theme (hub brand ≠ action primary; Tezyuk still TezyukColors)',
  'cover': 'partial-theme (cover home FAB via SalecThemeExtension)',
};

const flutterThemeBacklog = <String>[
  // Forever-deferred — plan §5 Stage 3/4 non-goals + Stage 5 gate already covers token WCAG + web axe smoke.
  'DEFERRED forever: Cashier / supervisor / attendance / cover deep widget migration (strangler; plan non-goal of pixel-perfect all screens)',
  'DEFERRED forever: More goldens for every role screen (G-Agent…G-Attendance) — keep existing SalecButton + StateView goldens; expand only when a role screen is migrated',
  'DEFERRED forever: Flutter semantics/a11y suite beyond token WCAG (Stage 5 gate is tokens:wcag + web axe smoke; full Flutter semantics is out of this strangler)',
];

/// Stage 5 — local regression set (CI path may omit mobile until analyze path fixed).
const flutterStage5Regression = <String>[
  'test/unit/salec_theme_test.dart',
  'test/unit/salec_role_smoke_test.dart',
  'test/unit/app_theme_salec_bridge_test.dart',
  'test/unit/tezyuk_theme_test.dart',
  'test/unit/tezyuk_payments_salec_button_test.dart',
  'test/unit/tezyuk_cover_chrome_test.dart',
  'test/unit/app_typography_salec_bridge_test.dart',
  'test/widget/salec_design_system_test.dart',
  'test/golden/salec_button_golden_test.dart',
  'test/golden/salec_state_view_golden_test.dart',
];

bool get flutterStage5RegressionReady => flutterStage5Regression.length >= 8;
