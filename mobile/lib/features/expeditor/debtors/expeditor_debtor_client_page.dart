import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/api/api_exceptions.dart';
import '../../../core/api/field_api.dart';
import '../../../core/auth/session.dart';
import '../../../core/gps/gps_tracker.dart';
import '../../../core/ui/agent_ui.dart';
import '../../../core/utils/external_actions.dart';
import '../expeditor_providers.dart';
import '../payments/tezyuk_pay_chrome.dart';
import '../shared/expeditor_client_scope.dart';
import '../shared/expeditor_history_filter.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';
import 'expeditor_debtor_card.dart';
import 'expeditor_debtor_panels.dart';
import 'expeditor_debtor_payments_panel.dart';
import 'expeditor_debtor_visit_bar.dart';

/// Qarzdor kartochkasi: balans, sana filtri, Akt sverki / Buyurtmalar /
/// To'lovlar tablari va vizit sessiyasi (Yakunlash | Vozvrat | To'lov).
class ExpeditorDebtorClientPage extends ConsumerStatefulWidget {
  final int clientId;
  final Map<String, dynamic>? seed;

  const ExpeditorDebtorClientPage({
    super.key,
    required this.clientId,
    this.seed,
  });

  @override
  ConsumerState<ExpeditorDebtorClientPage> createState() =>
      _ExpeditorDebtorClientPageState();
}

class _ExpeditorDebtorClientPageState
    extends ConsumerState<ExpeditorDebtorClientPage> {
  bool _starting = false;
  bool _visitStarted = false;
  final Stopwatch _sw = Stopwatch();
  Timer? _timer;
  Duration _elapsed = Duration.zero;
  int _tab = 0;
  HistoryDateRange _range = debtorDefaultRange();
  bool _rangeTouched = false;

  Map<String, dynamic> get _seed => widget.seed ?? const {};

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  Future<void> _refresh() async {
    final q =
        (clientId: widget.clientId, from: _range.fromIso, to: _range.toIso);
    ref.invalidate(expeditorClientDetailProvider(widget.clientId));
    ref.invalidate(expeditorClientLedgerProvider(q));
    ref.invalidate(expeditorClientOrdersProvider(q));
  }

  @override
  Widget build(BuildContext context) {
    final detail = ref.watch(expeditorClientDetailProvider(widget.clientId));
    final d = detail.valueOrNull;
    final client =
        Map<String, dynamic>.from((d?['client'] as Map?) ?? const {});

    return Scaffold(
      backgroundColor: TzColors.background,
      appBar: _appBar(client),
      body: RefreshIndicator(
        color: TzColors.primary,
        onRefresh: _refresh,
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.fromLTRB(
            TzSpace.page,
            TzSpace.lg,
            TzSpace.page,
            TzSpace.xl,
          ),
          children: [
            _balanceCard(client),
            const SizedBox(height: TzSpace.lg),
            DebtorDateFilterCard(
              range: _range,
              onChanged: (r) => setState(() {
                _range = r;
                _rangeTouched = true;
              }),
              onReset: _rangeTouched
                  ? () => setState(() {
                        _range = debtorDefaultRange();
                        _rangeTouched = false;
                      })
                  : null,
            ),
            const SizedBox(height: TzSpace.lg),
            TzSegmentTabs(
              small: true,
              labels: [
                expeditorLabel('Акт сверки', 'Akt sverki'),
                expeditorLabel('Заказы', 'Buyurtmalar'),
                expeditorLabel('Оплаты', 'To\'lovlar'),
              ],
              selected: _tab,
              onSelect: (i) => setState(() => _tab = i),
            ),
            const SizedBox(height: TzSpace.md),
            _panel(detail),
          ],
        ),
      ),
      bottomNavigationBar: DebtorVisitBar(
        visitStarted: _visitStarted,
        starting: _starting,
        elapsed: _elapsed,
        onStart: () => _startVisit(d),
        onCancel: _confirmCancel,
        onFinish: _confirmFinish,
        onReturn: () => context.push(
          expeditorVisitReturnsPath(
            widget.clientId,
            clientName: client['name']?.toString() ??
                _seed['name']?.toString(),
          ),
        ),
        onPay: () => context.push(expeditorVisitPaymentsPath(widget.clientId)),
      ),
    );
  }

  Widget _panel(AsyncValue<Map<String, dynamic>> detail) {
    switch (_tab) {
      case 0:
        return DebtorLedgerPanel(clientId: widget.clientId, range: _range);
      case 1:
        return DebtorOrdersPanel(clientId: widget.clientId, range: _range);
      default:
        return detail.when(
          loading: () => const Padding(
            padding: EdgeInsets.all(TzSpace.xl),
            child: Center(
              child: CircularProgressIndicator(color: TzColors.primary),
            ),
          ),
          error: (e, _) =>
              DebtorPanelMessage(expeditorLabel('Ошибка: $e', 'Xatolik: $e')),
          data: (d) => DebtorPaymentsPanel(
            payments: (d['payments'] as List?) ?? const [],
            returns: (d['returns'] as List?) ?? const [],
            range: _range,
          ),
        );
    }
  }

  PreferredSizeWidget _appBar(Map<String, dynamic> client) {
    final rawName = client['name']?.toString().trim();
    final seedName = _seed['name']?.toString().trim();
    final name = (rawName != null && rawName.isNotEmpty)
        ? rawName
        : (seedName != null && seedName.isNotEmpty)
            ? seedName
            : expeditorLabel('Клиент', 'Mijoz');
    final due = expeditorDebtorDueLabel(_seed['overdue_at']?.toString());
    return tzPayAppBar(
      leading: const Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          TzBackSquare(),
          SizedBox(width: TzSpace.md),
          TzStoreAvatar(),
        ],
      ),
      title: name,
      subtitle: due == null
          ? null
          : Text(
              due.$1,
              style: TzText.labelSm.copyWith(
                color: due.$2 ? TzColors.error : TzColors.onSurfaceVariant,
              ),
            ),
      actions: [
        SizedBox(
          height: 44,
          child: OutlinedButton.icon(
            style: OutlinedButton.styleFrom(
              backgroundColor: TzColors.surfaceLowest,
              minimumSize: const Size(0, 44),
              padding: const EdgeInsets.symmetric(horizontal: 12),
              textStyle: TzText.labelMd,
            ),
            onPressed: () => _openLocation(client),
            icon: const Icon(Icons.map_outlined, size: 18),
            label: Text(expeditorLabel('Адрес', 'Manzil')),
          ),
        ),
      ],
    );
  }

  Widget _balanceCard(Map<String, dynamic> client) {
    final address = client['address']?.toString() ??
        client['full_address']?.toString() ??
        _seed['address']?.toString();
    return DebtorBalanceCard(
      balance: (client['balance'] as num?)?.toDouble() ??
          (client['total_balance'] as num?)?.toDouble() ??
          (_seed['balance'] as num?)?.toDouble() ??
          0,
      place: [address, client['landmark']?.toString()]
          .whereType<String>()
          .where((s) => s.trim().isNotEmpty)
          .join(' • '),
      onCall: () => _call(client),
    );
  }

  Future<void> _call(Map<String, dynamic> client) async {
    final phone = client['phone']?.toString() ?? _seed['phone']?.toString();
    if (!hasDialablePhone(phone)) {
      _toast(
        expeditorLabel('Номер телефона не указан', 'Telefon raqami yo\'q'),
      );
      return;
    }
    final ok = await launchPhoneCall(phone!);
    if (!ok) {
      _toast(
        expeditorLabel(
          'Не удалось позвонить',
          'Qo\'ng\'iroq qilib bo\'lmadi',
        ),
      );
    }
  }

  void _openLocation(Map<String, dynamic> client) {
    final lat = (client['latitude'] as num?)?.toDouble();
    final lng = (client['longitude'] as num?)?.toDouble();
    final name = client['name']?.toString() ?? _seed['name']?.toString() ?? '';
    if (lat != null && lng != null && lat != 0 && lng != 0) {
      context.push(
        '/exp-client-map',
        extra: {'name': name, 'lat': lat, 'lng': lng},
      );
      return;
    }
    _toast(
      expeditorLabel(
        'Координаты клиента не указаны',
        'Mijoz koordinatalari ko\'rsatilmagan',
      ),
    );
  }

  Future<void> _startVisit(Map<String, dynamic>? detail) async {
    final slug = ref.read(sessionProvider).tenantSlug ?? '';
    if (slug.isEmpty) return;
    final client =
        Map<String, dynamic>.from((detail?['client'] as Map?) ?? const {});
    setState(() => _starting = true);

    double? lat = (client['latitude'] as num?)?.toDouble();
    double? lng = (client['longitude'] as num?)?.toDouble();
    try {
      final pos =
          await ref.read(gpsTrackerProvider.notifier).getQuickPosition();
      if (pos != null) {
        lat = pos.latitude;
        lng = pos.longitude;
      }
    } catch (_) {}

    try {
      await ref.read(fieldApiProvider).createVisit(
            slug,
            clientId: widget.clientId,
            latitude: lat,
            longitude: lng,
          );
      if (!mounted) return;
      _toast(
        expeditorLabel('Визит начат', 'Tashrif boshlandi'),
        color: TzColors.success,
      );
      _beginSession();
    } on ApiException catch (e) {
      if (mounted) {
        _toast(
          expeditorLabel('Ошибка: ${e.message}', 'Xatolik: ${e.message}'),
          color: TzColors.error,
        );
      }
    } catch (e) {
      if (mounted) {
        _toast(
          expeditorLabel('Ошибка: $e', 'Xatolik: $e'),
          color: TzColors.error,
        );
      }
    } finally {
      if (mounted) setState(() => _starting = false);
    }
  }

  void _beginSession() {
    _sw
      ..reset()
      ..start();
    _timer?.cancel();
    _timer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (!mounted) return;
      setState(() => _elapsed = _sw.elapsed);
    });
    setState(() {
      _visitStarted = true;
      _elapsed = Duration.zero;
    });
  }

  Future<void> _confirmFinish() async {
    final ok = await showDebtorConfirmDialog(
      context,
      title: expeditorLabel('Завершить визит?', 'Tashrifni yakunlaysizmi?'),
      message: expeditorLabel(
        'После завершения визита вы не сможете внести изменения. Завершить?',
        'Tashrif yakunlangach o\'zgartirish kiritib bo\'lmaydi. Yakunlaysizmi?',
      ),
      confirmText: expeditorLabel('Завершить', 'Yakunlash'),
      confirmColor: TzColors.error,
    );
    if (ok != true) return;
    _timer?.cancel();
    _sw.stop();
    if (!mounted) return;
    _toast(
      expeditorLabel('Визит завершён', 'Tashrif yakunlandi'),
      color: TzColors.success,
    );
    setState(() => _visitStarted = false);
  }

  Future<void> _confirmCancel() async {
    final ok = await showDebtorConfirmDialog(
      context,
      title: expeditorLabel('Внимание!', 'Diqqat!'),
      message: expeditorLabel(
        'Если вы отмените визит, связанные действия будут удалены.',
        'Tashrifni bekor qilsangiz, bog\'liq amallar o\'chiriladi.',
      ),
      confirmText: expeditorLabel('Отменить визит', 'Tashrifni bekor qilish'),
      confirmColor: TzColors.primary,
    );
    if (ok != true) return;
    _timer?.cancel();
    _sw.stop();
    if (!mounted) return;
    _toast(expeditorLabel('Визит отменён', 'Tashrif bekor qilindi'));
    setState(() => _visitStarted = false);
  }

  void _toast(String msg, {Color color = TzColors.warning}) {
    if (!mounted) return;
    showAgentToast(context, msg, accentColor: color);
  }
}
