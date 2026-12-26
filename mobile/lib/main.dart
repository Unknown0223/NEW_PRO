import 'dart:async';
import 'dart:io' show Platform;
import 'dart:ui' show PlatformDispatcher;

import 'package:device_info_plus/device_info_plus.dart';
import 'package:flutter/foundation.dart' show FlutterError, kIsWeb;
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/date_symbol_data_local.dart';

import 'core/api/api_base_url.dart';
import 'core/api/dio_client.dart';
import 'core/auth/mobile_session_guard.dart';
import 'core/auth/session.dart';
import 'core/config/env_loader.dart';
import 'core/database/app_database.dart';
import 'core/errors/error_reporter.dart';
import 'core/notifications/mobile_local_notification_service.dart';
import 'core/prefs/agent_local_prefs_provider.dart';
import 'core/prefs/app_prefs.dart';
import 'features/expeditor/shared/tezyuk_expeditor_chrome.dart';
import 'features/expeditor/shared/tezyuk_stitch.dart';
import 'core/config/app_product.dart';
import 'core/theme/app_theme.dart';
import 'core/theme/tezyuk_theme.dart';
import 'core/sync/sync_engine.dart';
import 'core/time/server_clock.dart';
import 'core/time/work_region_time.dart';
import 'core/update/app_update_listener.dart';
import 'features/auth/biometric_setup_listener.dart';
import 'features/auth/face_verification_listener.dart';
import 'routing/app_router.dart';

Future<void> main() async {
  await runZonedGuarded(() async {
    WidgetsFlutterBinding.ensureInitialized();
    await initializeDateFormatting('ru');
    await initializeDateFormatting('uz');
    await loadAppEnv();
    await MobileLocalNotificationService.instance.init();
    await _initServerClockPersistence();

    if (!kIsWeb && Platform.isAndroid) {
      final info = await DeviceInfoPlugin().androidInfo;
      configureApiHostForAndroidEmulator(!info.isPhysicalDevice);
      debugPrint('[SalesDoc] API (resolved): ${resolveApiBaseUrl()}');
    }

    // Uncaught Flutter/zone xatolari — diagnostika jurnaliga (to‘liq stack + kontekst).
    FlutterError.onError = (details) {
      FlutterError.presentError(details);
      ErrorReporter.instance?.reportFlutterError(details);
    };
    PlatformDispatcher.instance.onError = (error, stack) {
      ErrorReporter.instance?.reportFatal(error, stack, extra: {'source': 'platform_dispatcher'});
      return true;
    };

    runApp(const ProviderScope(child: SalesDocApp()));
  }, (error, stack) {
    ErrorReporter.instance?.reportFatal(error, stack, extra: {'source': 'zone'});
  });
}

/// Server-langarlangan soatni diskdagi «floor» bilan bog‘laymiz:
/// restartdan keyin ham ishonchli vaqt orqaga ketmaydi (qurilma soati
/// orqaga surilsa ham aldab bo‘lmaydi).
Future<void> _initServerClockPersistence() async {
  try {
    final db = AppDatabase();
    final floorIso = await db.getSyncMeta('server_clock_floor_utc');
    final floorDevIso = await db.getSyncMeta('server_clock_floor_dev_utc');
    ServerClock.instance.loadPersisted(
      parseUtcIso(floorIso),
      parseUtcIso(floorDevIso),
    );
    ServerClock.instance.configurePersistence((serverUtc, deviceUtc) {
      db.setSyncMeta('server_clock_floor_utc', serverUtc.toIso8601String());
      db.setSyncMeta('server_clock_floor_dev_utc', deviceUtc.toIso8601String());
    });
  } catch (_) {
    // Saqlash mavjud bo‘lmasa — soat baribir jonli langar bilan ishlaydi.
  }
}

class SalesDocApp extends ConsumerStatefulWidget {
  const SalesDocApp({super.key});

  @override
  ConsumerState<SalesDocApp> createState() => _SalesDocAppState();
}

class _SalesDocAppState extends ConsumerState<SalesDocApp> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      ref.read(dioProvider); // ErrorReporter.bind
      ErrorReporter.instance?.flush();
    });
  }

  @override
  Widget build(BuildContext context) {
    // watch — router Provider tirik qolsin (read-only da dispose → Duplicate GlobalKeys).
    final router = ref.watch(appRouterProvider);
    final themeMode = ref.watch(appThemeModeProvider);

    // Keep autoFlush alive by reading it in build
    ref.watch(autoFlushProvider);

    final tezyuk = isTezyukProduct;
    // Stage 4+ strangler: role accent on ThemeExtension; action primary stays SalecTokens.
    final sessionRole = ref.watch(sessionProvider.select((s) => s.user?.role));
    final roleKey = sessionRole ?? 'agent';
    final salesTheme = AppTheme.roleTheme(roleKey);
    final salesDark = AppTheme.darkRoleTheme(roleKey);
    final baseLight = tezyuk ? buildTezyukTheme() : salesTheme;
    final stitchExpeditor = roleKey == 'expeditor' && useTezyukExpeditorUi;
    final localeCode =
        ref.watch(agentLocalPrefsProvider).valueOrNull?.locale ?? expeditorUiLocale();
    setExpeditorUiLocale(localeCode);
    return MobileSessionGuard(
      child: MaterialApp.router(
        title: tezyuk ? 'TezYuk' : 'Sales Arena',
        debugShowCheckedModeBanner: false,
        locale: Locale(expeditorUiLocale()),
        supportedLocales: const [Locale('ru'), Locale('uz')],
        localizationsDelegates: const [
          GlobalMaterialLocalizations.delegate,
          GlobalWidgetsLocalizations.delegate,
          GlobalCupertinoLocalizations.delegate,
        ],
        theme: stitchExpeditor
            ? buildExpeditorStitchTheme(baseLight)
            : baseLight,
        darkTheme: tezyuk ? buildTezyukTheme() : salesDark,
        themeMode: tezyuk || stitchExpeditor ? ThemeMode.light : themeMode,
        routerConfig: router,
        builder: (context, child) => AppUpdateListener(
          child: BiometricSetupListener(
            child: FaceVerificationListener(
              child: KeyedSubtree(
                key: ValueKey(expeditorUiLocale()),
                child: child ?? const SizedBox.shrink(),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
