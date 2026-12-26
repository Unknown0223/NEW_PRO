import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/api/expeditor_share_api.dart';
import '../../../core/auth/session.dart';
import '../../agent/orders/order_create_models.dart' show formatMoneySpaced;
import '../expeditor_providers.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';
import 'share_models.dart';
import 'share_stitch_widgets.dart';

/// Stitch `ulashish_zakaz_tanlash` (1-qadam) + `ulashish_qabulchi_tanlash` (2-qadam).
class ExpeditorShareCreatePage extends ConsumerStatefulWidget {
  const ExpeditorShareCreatePage({super.key});

  @override
  ConsumerState<ExpeditorShareCreatePage> createState() =>
      _ExpeditorShareCreatePageState();
}

class _ExpeditorShareCreatePageState
    extends ConsumerState<ExpeditorShareCreatePage> {
  bool _busy = false;
  String? _error;
  int _step = 0;
  int? _receiverUserId;
  List<Map<String, dynamic>> _recipients = const [];
  Set<int> _lockedOrderIds = const {};
  final _selected = <int>{};
  String _orderQuery = '';
  String _recipientQuery = '';

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _loadRecipients());
  }

  Future<void> _loadRecipients() async {
    final slug = ref.read(sessionProvider).tenantSlug ?? '';
    if (slug.isEmpty) return;
    final api = ref.read(expeditorShareApiProvider);
    try {
      final rows = await api.listRecipients(slug);
      if (!mounted) return;
      setState(() => _recipients = rows);
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = '$e');
    }
    try {
      final outbox = await api.list(slug, box: 'outbox');
      final locked = outbox
          .map(ShareRequestSummary.fromJson)
          .expand((r) => r.orders)
          .where((o) => o.locked)
          .map((o) => o.orderId)
          .toSet();
      if (!mounted) return;
      setState(() => _lockedOrderIds = locked);
    } catch (_) {}
  }

  Future<void> _submit() async {
    final slug = ref.read(sessionProvider).tenantSlug ?? '';
    final receiver = _receiverUserId;
    if (_selected.isEmpty || receiver == null) {
      setState(() => _error = expeditorLabel(
            'Выберите заказы и получателя',
            'Zakazlar va qabulchini tanlang',
          ),);
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final row = await ref.read(expeditorShareApiProvider).create(
            slug,
            orderIds: _selected.toList(),
            receiverUserId: receiver,
          );
      if (!mounted) return;
      final id = (row['id'] as num?)?.toInt();
      if (id != null) {
        context.go('/exp-share/$id');
      } else {
        context.pop();
      }
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = '$e');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  bool _orderMatches(Map<String, dynamic> r) {
    final q = _orderQuery.trim().toLowerCase();
    if (q.isEmpty) return true;
    return [r['client_name'], r['address'], r['order_number']]
        .map((v) => (v ?? '').toString().toLowerCase())
        .any((v) => v.contains(q));
  }

  String _recipientName(Map<String, dynamic> r) {
    final n = r['name']?.toString().trim() ?? '';
    return n.isEmpty ? '—' : n;
  }

  Widget _errorText() => Padding(
        padding: const EdgeInsets.only(bottom: TzSpace.sm),
        child: Text(
          _error!,
          style: TzText.bodySm.copyWith(color: TzColors.error),
        ),
      );

  @override
  Widget build(BuildContext context) {
    final visits = ref.watch(expeditorVisitsProvider('active'));
    final orders = (visits.valueOrNull ?? const <Map<String, dynamic>>[])
        .where((r) => r['order_id'] is num)
        .where((r) => !_lockedOrderIds.contains((r['order_id'] as num).toInt()))
        .toList();
    return PopScope(
      canPop: _step == 0,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) setState(() => _step = 0);
      },
      child: _step == 0 ? _ordersStep(visits, orders) : _receiverStep(orders),
    );
  }

  Widget _ordersStep(
    AsyncValue<List<Map<String, dynamic>>> visits,
    List<Map<String, dynamic>> orders,
  ) {
    final shown = orders.where(_orderMatches).toList();
    final count = _selected.length;
    return Scaffold(
      backgroundColor: TzColors.background,
      appBar: ShareHeader(
        title: expeditorLabel('Выберите заказы', 'Zakazlarni tanlang'),
        subtitle: expeditorLabel(
          'Только недоставленные и не в открытом запросе',
          'Faqat yetkazilmagan va ochiq so\'rovda bo\'lmaganlar',
        ),
      ),
      body: visits.isLoading && orders.isEmpty
          ? const Center(
              child: CircularProgressIndicator(color: TzColors.primary),
            )
          : ListView(
              padding: const EdgeInsets.fromLTRB(
                TzSpace.page,
                TzSpace.lg,
                TzSpace.page,
                TzSpace.xl,
              ),
              children: [
                ShareSearchField(
                  hint: expeditorLabel(
                    'Поиск по клиенту, району или №...',
                    'Mijoz, hudud yoki № bo\'yicha qidirish...',
                  ),
                  onChanged: (v) => setState(() => _orderQuery = v),
                ),
                const SizedBox(height: TzSpace.md),
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        expeditorLabel(
                          'Доступные заказы (${orders.length})',
                          'Mavjud zakazlar (${orders.length})',
                        ),
                        style: TzText.labelMd
                            .copyWith(color: TzColors.onSurfaceVariant),
                      ),
                    ),
                    GestureDetector(
                      onTap: _busy
                          ? null
                          : () => setState(() => _selected.addAll(
                                shown.map((r) => (r['order_id'] as num).toInt()),
                              ),),
                      child: Text(
                        expeditorLabel('Выбрать все', 'Barchasini belgilash'),
                        style: TzText.labelMd.copyWith(color: TzColors.primary),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: TzSpace.md),
                if (visits.hasError)
                  ShareBanner(
                    icon: Icons.error_outline,
                    text: '${visits.error}',
                    bg: TzColors.errorContainer,
                    fg: TzColors.onErrorContainer,
                  )
                else if (orders.isEmpty)
                  Text(
                    expeditorLabel(
                      'Нет заказов для передачи',
                      'Ulashish uchun zakaz yo\'q',
                    ),
                    style:
                        TzText.bodyMd.copyWith(color: TzColors.onSurfaceVariant),
                  ),
                for (var i = 0; i < shown.length; i++) ...[
                  if (i > 0) const SizedBox(height: TzSpace.sm),
                  _orderRow(shown[i]),
                ],
              ],
            ),
      bottomNavigationBar: ShareBottomBar(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (_error != null) _errorText(),
            Text(
              expeditorLabel('Выбрано: $count', '$count ta tanlandi'),
              style: TzText.titleMd.copyWith(fontFamily: TzFonts.display),
            ),
            const SizedBox(height: TzSpace.sm),
            ShareButton(
              label: expeditorLabel('Продолжить', 'Davom etish'),
              onPressed: count == 0 || _busy
                  ? null
                  : () => setState(() {
                        _error = null;
                        _step = 1;
                      }),
              height: 44,
              textStyle: TzText.labelMd,
              expanded: true,
            ),
          ],
        ),
      ),
    );
  }

  Widget _orderRow(Map<String, dynamic> r) {
    final id = (r['order_id'] as num).toInt();
    final items = (r['item_count'] as num?)?.toInt();
    final sum = (r['total_sum'] as num?)?.toDouble() ?? 0;
    return ShareOrderRow(
      number: shareOrderNumber(r, id),
      name: r['client_name']?.toString() ?? '—',
      subtitle: items == null
          ? null
          : expeditorLabel('$items товаров', '$items ta mahsulot'),
      photoUrl: r['photo_url']?.toString(),
      checked: _selected.contains(id),
      onChanged: _busy
          ? null
          : (v) => setState(() => v ? _selected.add(id) : _selected.remove(id)),
      trailing: shareAmount(formatMoneySpaced(sum)),
    );
  }

  Widget _receiverStep(List<Map<String, dynamic>> orders) {
    final picked = orders
        .where((r) => _selected.contains((r['order_id'] as num).toInt()))
        .fold<double>(0, (s, r) => s + ((r['total_sum'] as num?)?.toDouble() ?? 0));
    final q = _recipientQuery.trim().toLowerCase();
    final shown = _recipients
        .where((r) => q.isEmpty || _recipientName(r).toLowerCase().contains(q))
        .toList();
    return Scaffold(
      backgroundColor: TzColors.background,
      appBar: ShareHeader(
        title: expeditorLabel('Кому отправить', 'Kimga yuborish'),
        subtitle: expeditorLabel(
          'Выбрано заказов: ${_selected.length} • ${formatMoneySpaced(picked)} сум',
          '${_selected.length} ta zakaz tanlangan • ${formatMoneySpaced(picked)} so\'m',
        ),
        onBack: () => setState(() => _step = 0),
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(
          TzSpace.page,
          TzSpace.lg,
          TzSpace.page,
          TzSpace.xl,
        ),
        children: [
          ShareSearchField(
            hint: expeditorLabel(
              'Поиск экспедитора или склада...',
              'Ekspeditor yoki ombor qidirish...',
            ),
            onChanged: (v) => setState(() => _recipientQuery = v),
          ),
          const SizedBox(height: TzSpace.md),
          if (_recipients.isEmpty)
            Text(
              expeditorLabel('Получатель не найден', 'Qabulchi topilmadi'),
              style: TzText.bodyMd.copyWith(color: TzColors.onSurfaceVariant),
            ),
          for (var i = 0; i < shown.length; i++) ...[
            if (i > 0) const SizedBox(height: TzSpace.sm),
            _recipientRow(shown[i]),
          ],
        ],
      ),
      bottomNavigationBar: ShareBottomBar(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (_error != null) _errorText(),
            ShareButton(
              label: expeditorLabel('Отправить запрос', 'So\'rovni yuborish'),
              icon: Icons.send,
              onPressed: _busy || _receiverUserId == null ? null : _submit,
              expanded: true,
            ),
          ],
        ),
      ),
    );
  }

  Widget _recipientRow(Map<String, dynamic> r) {
    final id = (r['user_id'] as num?)?.toInt();
    final on = id != null && id == _receiverUserId;
    return Material(
      color: TzColors.surfaceLowest,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(TzRadius.lg),
        side: BorderSide(
          color: on ? TzColors.primary : TzColors.outlineVariant,
        ),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: _busy || id == null
            ? null
            : () => setState(() {
                  _receiverUserId = id;
                  _error = null;
                }),
        child: Padding(
          padding: const EdgeInsets.all(TzSpace.lg),
          child: Row(
            children: [
              Icon(
                on ? Icons.radio_button_checked : Icons.radio_button_unchecked,
                size: 20,
                color: on ? TzColors.primary : TzColors.outline,
              ),
              const SizedBox(width: TzSpace.md),
              Expanded(child: Text(_recipientName(r), style: TzText.titleMd)),
            ],
          ),
        ),
      ),
    );
  }
}
