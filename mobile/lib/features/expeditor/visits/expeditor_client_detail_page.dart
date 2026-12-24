import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/api/api_exceptions.dart';
import '../../../core/api/expeditor_api.dart';
import '../../../core/api/field_api.dart';
import '../../../core/api/mobile_api.dart';
import '../../../core/auth/biometric_transaction_confirm.dart';
import '../../../core/auth/session.dart';
import '../../../core/gps/gps_tracker.dart';
import '../../../core/config/app_product.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/ui/agent_ui.dart';
import '../../../core/utils/external_actions.dart';
import '../../../core/format/money_display.dart';
import '../config/expeditor_config_enforcement.dart';
import '../expeditor_providers.dart';
import '../expeditor_status_labels.dart';
import '../shared/expeditor_client_scope.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';
import 'expeditor_client_detail_tezyuk.dart';
import 'expeditor_photo_flow.dart';
import 'expeditor_photo_section.dart';
import 'expeditor_return_reason_sheet.dart';
import 'expeditor_visit_dialogs.dart';
import 'expeditor_visit_step_gate.dart';
import 'tezyuk_order_action_card.dart';

/// Ekspeditor mijoz kartasi (Маршруты → mijoz) + vizit sessiyasi.
class ExpeditorClientDetailPage extends ConsumerStatefulWidget {
  final int clientId;
  final Map<String, dynamic>? data;

  const ExpeditorClientDetailPage(
      {super.key, required this.clientId, this.data,});

  @override
  ConsumerState<ExpeditorClientDetailPage> createState() =>
      _ExpeditorClientDetailPageState();
}

class _ExpeditorClientDetailPageState
    extends ConsumerState<ExpeditorClientDetailPage> {
  bool _starting = false;
  bool _busy = false;
  bool _visitStarted = false;
  int _photoRefreshTick = 0;
  int _photoToday = 0;
  DateTime? _sessionStart;
  Duration _elapsed = Duration.zero;
  Timer? _timer;

  Map<String, dynamic> get _d => widget.data ?? const {};

  String get _name =>
      _d['client_name']?.toString() ??
      _d['name']?.toString() ??
      expeditorLabel('Клиент', 'Mijoz');
  double get _balance =>
      (_d['balance'] as num?)?.toDouble() ??
      (_d['total_balance'] as num?)?.toDouble() ??
      0;
  String? get _phone => _d['phone']?.toString();
  double? get _lat => (_d['latitude'] as num?)?.toDouble();
  double? get _lng => (_d['longitude'] as num?)?.toDouble();
  int? get _orderId => _d['order_id'] as int?;
  double get _orderSum => (_d['total_sum'] as num?)?.toDouble() ?? 0;
  bool get _readOnly => _d['readonly'] == true;

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  Future<void> _call() async {
    if (!hasDialablePhone(_phone)) {
      _toast(expeditorLabel('Номер телефона не указан', 'Telefon raqami yo\'q'));
      return;
    }
    final ok = await launchPhoneCall(_phone!);
    if (!ok) {
      _toast(expeditorLabel('Не удалось позвонить', 'Qo\'ng\'iroq qilib bo\'lmadi'));
    }
  }

  Future<void> _location() async {
    final lat = _lat;
    final lng = _lng;
    if (lat != null && lng != null && lat != 0 && lng != 0) {
      context.push('/exp-client-map', extra: {
        'name': _name,
        'lat': lat,
        'lng': lng,
      },);
      return;
    }
    _toast(expeditorLabel(
      'Координаты клиента не указаны',
      'Mijoz koordinatasi yo\'q',
    ),);
  }

  /// Konfiguratsiya talab qilsa — vizit boshlashdan oldin bugungi fotohisobot
  /// majburiy. Bo'lmasa foto olishni taklif qiladi.
  Future<bool> _ensurePhotoBeforeVisit() async {
    final slug = ref.read(sessionProvider).tenantSlug ?? '';
    if (slug.isEmpty) return true;
    try {
      final photos = await ref
          .read(mobileApiProvider)
          .getClientPhotoReports(slug, widget.clientId);
      final now = DateTime.now();
      final hasToday = photos.any((p) {
        final dt = DateTime.tryParse(p.createdAt)?.toLocal();
        return dt != null &&
            dt.year == now.year &&
            dt.month == now.month &&
            dt.day == now.day;
      });
      if (hasToday) return true;
    } catch (_) {}
    final ok = await _confirmDialog(
      icon: Icons.photo_camera_outlined,
      iconColor: AppColors.expeditorAccent,
      title: expeditorLabel('Нужен фотоотчёт', 'Foto otchot kerak'),
      message: expeditorLabel(
        'Перед началом визита необходимо добавить фотоотчёт. Сделать фото сейчас?',
        'Tashrifni boshlashdan oldin foto otchot qo\'shish kerak. Hozir suratga olasizmi?',
      ),
      confirmText: expeditorLabel('Сделать фото', 'Foto olish'),
      confirmColor: AppColors.expeditorAccent,
    );
    if (ok != true) return false;
    final res = await captureAndUploadExpeditorPhoto(
      context: context,
      ref: ref,
      slug: slug,
      clientId: widget.clientId,
    );
    if (res == null) return false;
    if (mounted) setState(() => _photoRefreshTick++);
    return true;
  }

  Future<void> _startVisit() async {
    final slug = ref.read(sessionProvider).tenantSlug ?? '';
    if (slug.isEmpty) return;

    final policy = ExpeditorConfigPolicy.fromMobileConfig(
        ref.read(sessionProvider).mobileConfig,);
    if (policy.requirePhotoReportBeforeVisit) {
      final ok = await _ensurePhotoBeforeVisit();
      if (!ok || !mounted) return;
    }

    setState(() => _starting = true);
    double? lat = _lat;
    double? lng = _lng;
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
        expeditorLabel('Визит начат: $_name', 'Tashrif boshlandi: $_name'),
        color: AppColors.success,
      );
      _beginSession();
    } on ApiException catch (e) {
      if (mounted) {
        _toast(
          expeditorLabel('Ошибка: ${e.message}', 'Xatolik: ${e.message}'),
          color: AppColors.error,
        );
      }
    } catch (e) {
      if (mounted) {
        _toast(expeditorLabel('Ошибка: $e', 'Xatolik: $e'), color: AppColors.error);
      }
    } finally {
      if (mounted) setState(() => _starting = false);
    }
  }

  void _beginSession() {
    _sessionStart = DateTime.now();
    _timer?.cancel();
    _timer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (!mounted || _sessionStart == null) return;
      setState(() => _elapsed = DateTime.now().difference(_sessionStart!));
    });
    setState(() {
      _visitStarted = true;
      _elapsed = Duration.zero;
    });
  }

  Future<void> _confirmFinish() async {
    final ok = await _confirmDialog(
      icon: Icons.priority_high_rounded,
      iconColor: AppColors.error,
      title: expeditorLabel('Завершить визит?', 'Vizitni yakunlash?'),
      message: expeditorLabel(
        'После завершения визита вы не сможете внести изменения. Вы уверены, что хотите завершить визит?',
        'Yakunlagach o\'zgartirish kiritib bo\'lmaydi. Vizitni yakunlaysizmi?',
      ),
      confirmText: expeditorLabel('Завершить', 'Yakunlash'),
      confirmColor: AppColors.error,
    );
    if (ok != true) return;
    _timer?.cancel();
    if (!mounted) return;
    _toast(
      expeditorLabel('Визит завершён', 'Vizit yakunlandi'),
      color: AppColors.success,
    );
    if (context.canPop()) context.pop();
  }

  Future<void> _confirmCancel() async {
    final ok = await _confirmDialog(
      icon: Icons.priority_high_rounded,
      iconColor: AppColors.expeditorAccent,
      title: expeditorLabel('Внимание!', 'Diqqat!'),
      message: expeditorLabel(
        'Если вы отмените визит, все связанные с ним действия будут удалены.',
        'Tashrifni bekor qilsangiz, unga bog\'liq amallar o\'chiriladi.',
      ),
      confirmText: expeditorLabel('Отменить визит', 'Tashrifni bekor qilish'),
      confirmColor: AppColors.expeditorAccent,
    );
    if (ok != true) return;
    _timer?.cancel();
    if (!mounted) return;
    _toast(expeditorLabel('Визит отменён', 'Tashrif bekor qilindi'));
    if (context.canPop()) context.pop();
  }

  Color _tone(Color c) {
    if (!useTezyukExpeditorUi) return c;
    if (c == AppColors.error) return TzColors.error;
    if (c == AppColors.success) return TzColors.success;
    return TzColors.primary;
  }

  Future<bool?> _confirmDialog({
    required IconData icon,
    required Color iconColor,
    required String title,
    required String message,
    required String confirmText,
    required Color confirmColor,
  }) =>
      showExpeditorVisitConfirm(
        context,
        icon: icon,
        iconColor: _tone(iconColor),
        title: title,
        message: message,
        confirmText: confirmText,
        confirmColor: _tone(confirmColor),
      );

  Future<void> _addPayment() async {
    await context.push(expeditorVisitPaymentsPath(widget.clientId));
    if (!mounted) return;
    final orderId = _orderId;
    if (orderId != null) {
      ref.invalidate(expeditorPaymentContextProvider(orderId));
      ref.invalidate(expeditorOrderDetailProvider(orderId));
    }
  }

  void _toast(String msg, {Color color = AppColors.warning}) {
    if (!mounted) return;
    showAgentToast(context, msg, accentColor: color);
  }

  String _fmtDur(Duration d) {
    final m = d.inMinutes.remainder(60).toString().padLeft(2, '0');
    final s = d.inSeconds.remainder(60).toString().padLeft(2, '0');
    final h = d.inHours;
    return h > 0 ? '${h.toString().padLeft(2, '0')}:$m:$s' : '$m:$s';
  }

  @override
  Widget build(BuildContext context) {
    if (useTezyukExpeditorUi) return _buildTezyuk();
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        title: Text(
          _readOnly
              ? expeditorLabel('Завершённый визит', 'Yakunlangan tashrif')
              : expeditorLabel('Клиент', 'Mijoz'),
        ),
        actions: [
          PopupMenuButton<String>(
            onSelected: (v) {
              if (v == 'location') _location();
            },
            itemBuilder: (_) => [
              PopupMenuItem(
                value: 'location',
                child: Text(expeditorLabel('Карта', 'Xarita')),
              ),
            ],
          ),
        ],
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.all(12),
            child: AgentSurfaceCard(
              padding: EdgeInsets.zero,
              child: Column(
                children: [
                  Padding(
                    padding: const EdgeInsets.all(14),
                    child: Row(
                      children: [
                        Container(
                          width: 46,
                          height: 46,
                          decoration: BoxDecoration(
                            color: AppColors.surfaceVariant,
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: const Icon(Icons.storefront_outlined,
                              color: AppColors.textSecondary,),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(_name,
                                  maxLines: 2,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                      fontSize: 16,
                                      fontWeight: FontWeight.w800,),),
                              const SizedBox(height: 4),
                              Text.rich(TextSpan(
                                text: expeditorLabel(
                                  'Общий баланс: ',
                                  'Umumiy balans: ',
                                ),
                                style: const TextStyle(
                                  fontSize: 14,
                                  fontWeight: FontWeight.w600,
                                  color: AppColors.textMuted,
                                ),
                                children: [
                                  TextSpan(
                                    text: formatMoneySpaced(_balance),
                                    style: TextStyle(
                                      color: colorForClientBalance(_balance),
                                      fontWeight: FontWeight.w800,
                                    ),
                                  ),
                                ],
                              ),),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                  const Divider(height: 1, color: AppColors.borderLight),
                  IntrinsicHeight(
                    child: Row(
                      children: [
                        Expanded(
                            child:
                                _action(
                                  Icons.phone_outlined,
                                  expeditorLabel('Позвонить', 'Qo\'ng\'iroq qilish'),
                                  _call,
                                ),),
                        const VerticalDivider(
                            width: 1, color: AppColors.borderLight,),
                        Expanded(
                            child: _action(
                              Icons.location_on_outlined,
                              expeditorLabel('Карта', 'Xarita'),
                              _location,
                            ),),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
          Expanded(child: _ordersBody()),
        ],
      ),
      bottomNavigationBar: _readOnly ? null : _bottomBar(),
    );
  }

  Widget _ordersBody() {
    return ListView(
      padding: const EdgeInsets.fromLTRB(12, 4, 12, 12),
      children: [
        ExpeditorPhotoSection(
            key: ValueKey(_photoRefreshTick), clientId: widget.clientId,),
        const SizedBox(height: 16),
        Text(expeditorLabel('Заказы', 'Buyurtmalar'),
            style: const TextStyle(
                fontSize: 15,
                fontWeight: FontWeight.w800,
                color: AppColors.expeditorAccent,),),
        const SizedBox(height: 6),
        Container(height: 2, width: 64, color: AppColors.expeditorAccent),
        const SizedBox(height: 10),
        if (_orderId == null)
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 24),
            child: Center(
              child: Text(expeditorLabel('Пока здесь пусто', 'Hozircha bo\'sh'),
                  style: AppTypography.bodyMedium
                      .copyWith(color: AppColors.textMuted),),
            ),
          )
        else ...[
          Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: AppColors.surface,
            borderRadius: BorderRadius.circular(12),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(expeditorLabel('Общая сумма', 'Umumiy summa'),
                  style: AppTypography.bodyMedium
                      .copyWith(color: AppColors.textSecondary),),
              Text(formatMoneySpaced(_orderSum),
                  style: const TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.w800,
                      color: AppColors.expeditorAccent,),),
            ],
          ),
        ),
        const SizedBox(height: 10),
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: AppColors.surface,
            borderRadius: BorderRadius.circular(12),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Text.rich(TextSpan(
                    text: 'ID: ',
                    style: AppTypography.bodyMedium
                        .copyWith(color: AppColors.textMuted),
                    children: [
                      TextSpan(
                        text: _d['order_number']?.toString() ??
                            _orderId.toString(),
                        style: const TextStyle(
                            fontWeight: FontWeight.w800,
                            color: AppColors.textHeadline,),
                      ),
                    ],
                  ),),
                ],
              ),
              const SizedBox(height: 10),
              _orderRow(
                expeditorLabel('Тип заказа:', 'Zakaz turi:'),
                expeditorLabel('Заказ', 'Zakaz'),
              ),
              const SizedBox(height: 6),
              _orderRow(
                  expeditorLabel('Сумма:', 'Summa:'),
                  formatMoneySpaced(_orderSum),
                  valueColor: AppColors.expeditorAccent,),
            ],
          ),
        ),
        if (!_readOnly) ...[
          const SizedBox(height: 10),
          _statusActions(),
        ],
        ],
      ],
    );
  }

  (String, List<String>, bool) _orderActions(Map<String, dynamic> o) {
    final status = o['status']?.toString() ?? '';
    final next = ((o['allowed_next_statuses'] as List?) ?? const [])
        .map((e) => e.toString())
        .where((s) =>
            s != 'picking' &&
            s != 'confirmed' &&
            s != 'new' &&
            // «Отмена» — faqat ombor/zav.sklad uchun (skladdan chiqmaganini
            // bildiradi). Dastavchik buni qila olmaydi.
            s != 'cancelled',)
        .toList();
    final policy = ExpeditorConfigPolicy.fromMobileConfig(
        ref.read(sessionProvider).mobileConfig,);
    final showShelfReturn =
        status == 'delivered' && policy.allowReturnFromShelf;
    return (status, next, showShelfReturn);
  }

  /// Buyurtma holatini o'zgartirish amallari (Доставлено / Возврат / С полки).
  Widget _statusActions() {
    final orderId = _orderId;
    if (orderId == null) return const SizedBox.shrink();
    final detail = ref.watch(expeditorOrderDetailProvider(orderId));
    return detail.when(
      loading: () => const Padding(
        padding: EdgeInsets.symmetric(vertical: 18),
        child: Center(
            child: CircularProgressIndicator(color: AppColors.expeditorAccent),),
      ),
      error: (_, __) => const SizedBox.shrink(),
      data: (o) {
        final (status, next, showShelfReturn) = _orderActions(o);

        return Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: AppColors.surface,
            borderRadius: BorderRadius.circular(12),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(expeditorLabel('Статус заказа', 'Zakaz holati'),
                      style: AppTypography.bodyMedium
                          .copyWith(color: AppColors.textSecondary),),
                  _statusBadge(status),
                ],
              ),
              if (next.isEmpty && !showShelfReturn) ...[
                const SizedBox(height: 10),
                Text(expeditorLabel('Нет доступных действий', 'Amal yo\'q'),
                    style: AppTypography.caption
                        .copyWith(color: AppColors.textMuted),),
              ] else ...[
                if (!_visitStarted) ...[
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      const Icon(Icons.lock_outline,
                          size: 16, color: AppColors.textMuted,),
                      const SizedBox(width: 6),
                      Expanded(
                        child: Text(
                            expeditorLabel(
                              'Сначала начните визит',
                              'Avval tashrifni boshlang',
                            ),
                            style: AppTypography.caption
                                .copyWith(color: AppColors.textMuted),),
                      ),
                    ],
                  ),
                ],
                const SizedBox(height: 12),
                Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    for (final s in next) ...[
                      SizedBox(width: double.infinity, child: _statusButton(s)),
                      const SizedBox(height: 8),
                    ],
                    if (showShelfReturn)
                      SizedBox(width: double.infinity, child: _shelfReturnButton()),
                  ],
                ),
              ],
            ],
          ),
        );
      },
    );
  }

  Widget _statusBadge(String status) {
    Color c;
    switch (status) {
      case 'delivered':
        c = AppColors.success;
        break;
      case 'returned':
      case 'cancelled':
        c = AppColors.error;
        break;
      default:
        c = AppColors.expeditorAccent;
    }
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        color: c.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(8),
      ),
      child: Text(expeditorStatusLabel(status),
          style:
              TextStyle(color: c, fontWeight: FontWeight.w700, fontSize: 12),),
    );
  }

  String _statusActionLabel(String status) => switch (status) {
        'delivered' => expeditorLabel('Доставлено', 'Yetkazildi'),
        'returned' => expeditorLabel('Возврат', 'Qaytarish'),
        'delivering' => expeditorLabel('Отгрузить', 'Yuklash'),
        'cancelled' => expeditorLabel('Отменить', 'Bekor qilish'),
        _ => expeditorStatusLabel(status),
      };

  Widget _buildTezyuk() {
    final orderId = _orderId;
    final detail = orderId == null || _readOnly
        ? null
        : ref.watch(expeditorOrderDetailProvider(orderId));
    final o = detail?.valueOrNull;
    final acts = o == null ? null : _orderActions(o);
    final canAct = !_busy && _visitStarted;
    final actions = <TzOrderAction>[
      if (acts != null) ...[
        for (final s in acts.$2)
          TzOrderAction(
            _statusActionLabel(s),
            switch (s) {
              'delivered' => TzOrderActionTone.primary,
              'returned' => TzOrderActionTone.warning,
              'delivering' => TzOrderActionTone.secondary,
              _ => TzOrderActionTone.neutral,
            },
            canAct ? () => _confirmAndSetStatus(s, _statusActionLabel(s)) : null,
          ),
        if (acts.$3)
          TzOrderAction(
            expeditorLabel('Возврат с полки', 'Polkadan qaytarish'),
            TzOrderActionTone.error,
            canAct
                ? () => context.push(expeditorVisitReturnsPath(widget.clientId, clientName: _name))
                : null,
          ),
      ],
    ];
    final items = (_d['item_count'] as num?)?.toInt();
    final step = _readOnly
        ? VisitUiStep.statusPayment
        : nextVisitUiStep(visitStarted: _visitStarted, photoOk: _photoToday > 0);
    final e = _elapsed;
    String two(int v) => v.toString().padLeft(2, '0');

    return ExpeditorClientDetailTezyukView(
      name: _name,
      address: _d['address']?.toString(),
      photoUrl: _d['photo_url']?.toString(),
      rowStatus: _d['status']?.toString(),
      readOnly: _readOnly,
      started: _visitStarted,
      starting: _starting,
      elapsed:
          '${two(e.inHours)}:${two(e.inMinutes.remainder(60))}:${two(e.inSeconds.remainder(60))}',
      balance: _balance,
      stepIndex: step.index,
      onCall: _call,
      onLocation: _location,
      onStart: _startVisit,
      onFinish: _confirmFinish,
      onCancel: _confirmCancel,
      photoSection: ExpeditorPhotoSection(
        key: ValueKey(_photoRefreshTick),
        clientId: widget.clientId,
        visitStarted: _visitStarted,
        onTodayCountChanged: (n) {
          if (mounted && n != _photoToday) setState(() => _photoToday = n);
        },
      ),
      orderCard: orderId == null
          ? null
          : TzOrderActionCard(
              orderNumber: _d['order_number']?.toString() ?? '$orderId',
              title: items != null
                  ? expeditorLabel('$items товаров', '$items ta mahsulot')
                  : expeditorLabel('Заказ', 'Zakaz'),
              statusLabel: acts == null ? null : expeditorStatusLabel(acts.$1),
              orderSum: _orderSum,
              locked: !_readOnly && !_visitStarted,
              loading: detail?.isLoading ?? false,
              actions: actions,
              emptyText: acts != null && actions.isEmpty
                  ? expeditorLabel('Нет доступных действий', 'Amal yo\'q')
                  : null,
              onPayment: _readOnly ? null : _addPayment,
            ),
    );
  }

  Widget _statusButton(String status) {
    final label = _statusActionLabel(status);
    final color = switch (status) {
      'delivered' => AppColors.success,
      'returned' => AppColors.error,
      'delivering' => AppColors.expeditorAccent,
      _ => AppColors.textSecondary,
    };
    return SizedBox(
      height: 42,
      child: ElevatedButton(
        onPressed: (_busy || !_visitStarted)
            ? null
            : () => _confirmAndSetStatus(status, label),
        style: ElevatedButton.styleFrom(
          backgroundColor: color,
          foregroundColor: Colors.white,
          disabledBackgroundColor: AppColors.surfaceVariant,
          disabledForegroundColor: AppColors.textMuted,
          elevation: 0,
          shape:
              RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
          padding: const EdgeInsets.symmetric(horizontal: 18),
        ),
        child:
            Text(label, style: const TextStyle(fontWeight: FontWeight.w700)),
      ),
    );
  }

  Widget _shelfReturnButton() {
    return SizedBox(
      height: 42,
      child: OutlinedButton.icon(
        onPressed: (_busy || !_visitStarted)
            ? null
            : () => context.push(expeditorVisitReturnsPath(widget.clientId, clientName: _name)),
        style: OutlinedButton.styleFrom(
          foregroundColor: AppColors.expeditorAccent,
          disabledForegroundColor: AppColors.textMuted,
          side: BorderSide(
              color: _visitStarted
                  ? AppColors.expeditorAccent
                  : AppColors.borderLight,),
          shape:
              RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
          padding: const EdgeInsets.symmetric(horizontal: 14),
        ),
        icon: const Icon(Icons.assignment_return_outlined, size: 18),
        label: Text(expeditorLabel('Возврат с полки', 'Polkadan qaytarish'),
            style: const TextStyle(fontWeight: FontWeight.w700),),
      ),
    );
  }

  Future<void> _confirmAndSetStatus(String status, String label) async {
    // Vazvrat — sabab tanlash oynasi (konfiguratsiyaga ko'ra majburiy/ixtiyoriy).
    if (status == 'returned') {
      await _handleReturn(label);
      return;
    }
    final ok = await _confirmDialog(
      icon: Icons.help_outline,
      iconColor: status == 'cancelled'
          ? AppColors.error
          : AppColors.expeditorAccent,
      title: '$label?',
      message: expeditorLabel(
        'Изменить статус заказа на «$label»?',
        'Zakaz holatini «$label» qilinsinmi?',
      ),
      confirmText: label,
      confirmColor: status == 'cancelled'
          ? AppColors.error
          : AppColors.expeditorAccent,
    );
    if (ok == true) await _setOrderStatus(status, label);
  }

  Future<void> _handleReturn(String label) async {
    final policy = ExpeditorConfigPolicy.fromMobileConfig(
        ref.read(sessionProvider).mobileConfig,);
    final reason = await _returnReasonSheet(required: policy.returnReasonRequired);
    // null — bekor qilindi.
    if (reason == null) return;
    await _setOrderStatus('returned', label, reason: reason.isEmpty ? null : reason);
  }

  Future<String?> _returnReasonSheet({required bool required}) {
    return showModalBottomSheet<String>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppColors.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(18)),
      ),
      builder: (_) => ExpeditorReturnReasonSheet(required: required),
    );
  }

  Future<void> _setOrderStatus(String status, String label, {String? reason}) async {
    final orderId = _orderId;
    if (orderId == null) return;
    final slug = ref.read(sessionProvider).tenantSlug ?? '';
    if (slug.isEmpty) return;

    if (status == 'delivered' || status == 'returned') {
      final policy = ExpeditorConfigPolicy.fromMobileConfig(
          ref.read(sessionProvider).mobileConfig,);
      final reason = status == 'delivered'
          ? expeditorLabel('Подтвердите доставку', 'Yetkazishni tasdiqlang')
          : expeditorLabel('Подтвердите возврат', 'Qaytarishni tasdiqlang');
      final ok = await BiometricTransactionConfirm.confirm(
        ref,
        context: context,
        required: policy.fingerprintRequired,
        reason: reason,
      );
      if (!ok) return;
    }

    setState(() => _busy = true);
    try {
      await ref
          .read(expeditorApiProvider)
          .patchOrderStatus(slug, orderId, status, reason: reason);
      ref.invalidate(expeditorOrderDetailProvider(orderId));
      ref.invalidate(deliveriesProvider(null));
      ref.invalidate(expeditorVisitsProvider('active'));
      ref.invalidate(expeditorVisitsProvider('completed'));
      ref.invalidate(expeditorDashboardProvider);
      if (mounted) {
        _toast(
          expeditorLabel('Статус: $label', 'Holat: $label'),
          color: AppColors.success,
        );
      }
    } on ApiException catch (e) {
      if (mounted) {
        _toast(
          expeditorLabel('Ошибка: ${e.message}', 'Xatolik: ${e.message}'),
          color: AppColors.error,
        );
      }
    } catch (e) {
      if (mounted) {
        _toast(expeditorLabel('Ошибка: $e', 'Xatolik: $e'), color: AppColors.error);
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Widget _orderRow(String label, String value, {Color? valueColor}) => Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label,
              style: AppTypography.bodyMedium
                  .copyWith(color: AppColors.textMuted),),
          Text(value,
              style: TextStyle(
                  fontWeight: FontWeight.w700,
                  color: valueColor ?? AppColors.textHeadline,),),
        ],
      );

  Widget _bottomBar() {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: const BoxDecoration(
        color: AppColors.surface,
        boxShadow: [
          BoxShadow(
              color: Color(0x0F0F172A), blurRadius: 12, offset: Offset(0, -2),),
        ],
      ),
      child: SafeArea(
        top: false,
        child: _visitStarted ? _sessionControls() : _startButton(),
      ),
    );
  }

  Widget _startButton() => SizedBox(
        width: double.infinity,
        height: 52,
        child: ElevatedButton(
          onPressed: _starting ? null : _startVisit,
          style: ElevatedButton.styleFrom(
            backgroundColor: AppColors.expeditorAccent,
            foregroundColor: Colors.white,
            elevation: 0,
            shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(12),),
            textStyle:
                const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
          ),
          child: Text(
            _starting
                ? expeditorLabel('Начинаем…', 'Boshlanmoqda…')
                : expeditorLabel('Начать визит', 'Tashrifni boshlash'),
          ),
        ),
      );

  Widget _sessionControls() => Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Row(
            children: [
              _squareBtn(
                icon: Icons.close,
                color: AppColors.textSecondary,
                bg: AppColors.surfaceVariant,
                onTap: _confirmCancel,
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Container(
                  height: 48,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: AppColors.surfaceVariant,
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Text.rich(TextSpan(
                    text: expeditorLabel('Время сеанса: ', 'Seans vaqti: '),
                    style: AppTypography.bodyMedium
                        .copyWith(color: AppColors.textSecondary),
                    children: [
                      TextSpan(
                        text: _fmtDur(_elapsed),
                        style: const TextStyle(
                            fontWeight: FontWeight.w800,
                            color: AppColors.textHeadline,),
                      ),
                    ],
                  ),),
                ),
              ),
              const SizedBox(width: 10),
              SizedBox(
                height: 48,
                child: FilledButton(
                  style: FilledButton.styleFrom(
                    backgroundColor: AppColors.error,
                    padding: const EdgeInsets.symmetric(horizontal: 18),
                  ),
                  onPressed: _confirmFinish,
                  child: Text(expeditorLabel('Завершить', 'Yakunlash'),
                      style: const TextStyle(fontWeight: FontWeight.w700),),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          SizedBox(
            width: double.infinity,
            height: 52,
            child: ElevatedButton.icon(
              onPressed: _addPayment,
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.expeditorAccent,
                foregroundColor: Colors.white,
                elevation: 0,
                shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12),),
                textStyle:
                    const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
              ),
              icon: const Icon(Icons.add),
              label: Text(expeditorLabel('Добавить оплату', 'To\'lov qo\'shish')),
            ),
          ),
        ],
      );

  Widget _squareBtn({
    required IconData icon,
    required Color color,
    required Color bg,
    required VoidCallback onTap,
  }) =>
      Material(
        color: bg,
        borderRadius: BorderRadius.circular(10),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(10),
          child: SizedBox(
              width: 48, height: 48, child: Icon(icon, color: color),),
        ),
      );

  Widget _action(IconData icon, String label, VoidCallback onTap) => InkWell(
        onTap: onTap,
        child: SizedBox(
          height: 50,
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(icon, size: 20, color: AppColors.textSecondary),
              const SizedBox(width: 8),
              Text(label,
                  style: AppTypography.bodyMedium.copyWith(
                      fontWeight: FontWeight.w600,
                      color: AppColors.textSecondary,),),
            ],
          ),
        ),
      );
}
