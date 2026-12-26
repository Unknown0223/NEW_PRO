import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/api/expeditor_share_api.dart';
import '../../../core/auth/session.dart';
import '../../agent/orders/order_create_models.dart' show formatMoneySpaced;
import '../expeditor_providers.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';
import 'expeditor_share_return_page.dart';
import 'share_models.dart';
import 'share_stitch_widgets.dart';

/// Stitch `ulashish_so_rov_tafsiloti_yuboruvchi` + `ulashish_kelgan_so_rov_qabulchi`.
class ExpeditorShareDetailPage extends ConsumerStatefulWidget {
  final int requestId;
  const ExpeditorShareDetailPage({super.key, required this.requestId});

  @override
  ConsumerState<ExpeditorShareDetailPage> createState() =>
      _ExpeditorShareDetailPageState();
}

class _ExpeditorShareDetailPageState
    extends ConsumerState<ExpeditorShareDetailPage> {
  ShareDetail? _data;
  String? _error;
  bool _busy = false;
  Set<int>? _picked;

  static const _pending = {'kutilmoqda', 'korildi'};

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  Future<void> _load() async {
    final slug = ref.read(sessionProvider).tenantSlug ?? '';
    if (slug.isEmpty) return;
    try {
      final d = await loadShareDetail(ref, widget.requestId);
      if (!mounted) return;
      setState(() {
        _data = d;
        _picked ??= d.orders.map((o) => o.orderId).toSet();
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = '$e');
    }
  }

  Future<void> _run(Future<void> Function(String slug) action) async {
    final slug = ref.read(sessionProvider).tenantSlug ?? '';
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await action(slug);
      await _load();
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = '$e');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _accept(List<int> ids) => _run((slug) => ref
      .read(expeditorShareApiProvider)
      .accept(slug, widget.requestId, orderIds: ids),);

  Future<void> _rejectAll() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(expeditorLabel('Отклонить запрос?', 'So\'rovni rad etasizmi?')),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: Text(expeditorLabel('Нет', 'Yo\'q')),
          ),
          TextButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: Text(expeditorLabel('Отклонить', 'Rad etish')),
          ),
        ],
      ),
    );
    if (ok == true) await _accept(const []);
  }

  Future<void> _acceptReturn() => _run((slug) => ref
      .read(expeditorShareApiProvider)
      .acceptReturn(slug, widget.requestId),);

  Future<void> _openReturn() async {
    await Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => ExpeditorShareReturnPage(requestId: widget.requestId),
      ),
    );
    if (mounted) await _load();
  }

  @override
  Widget build(BuildContext context) {
    final d = _data;
    if (d == null) {
      return Scaffold(
        backgroundColor: TzColors.background,
        appBar: ShareHeader(
          title: expeditorLabel(
            'Запрос #${shareRequestCode(widget.requestId)}',
            'So\'rov #${shareRequestCode(widget.requestId)}',
          ),
        ),
        body: Center(
          child: _error != null
              ? Padding(
                  padding: const EdgeInsets.all(TzSpace.page),
                  child: Text(_error!, style: TzText.bodyMd),
                )
              : const CircularProgressIndicator(color: TzColors.primary),
        ),
      );
    }
    final visits = shareVisitIndex(
      ref.watch(expeditorVisitsProvider('active')).valueOrNull ?? const [],
    );
    final incoming = d.isReceiver && _pending.contains(d.status);
    return Scaffold(
      backgroundColor: TzColors.background,
      appBar: _header(d, incoming),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(
          TzSpace.page,
          TzSpace.lg,
          TzSpace.page,
          TzSpace.xl,
        ),
        children: [
          if (incoming)
            ShareBanner(
              icon: Icons.info_outline,
              text: expeditorLabel(
                'Неотмеченные заказы будут автоматически отклонены и возвращены отправителю.',
                'Belgilamagan zakazlaringiz avtomatik rad etilib, yuboruvchiga qaytadi.',
              ),
              bg: TzColors.secondaryContainer,
              fg: TzColors.onSecondaryContainer,
            )
          else if (!d.isReceiver && d.anyLocked)
            ShareBanner(
              icon: Icons.info_outline,
              text: expeditorLabel(
                'Действия по этим заказам недоступны — запрос открыт',
                'Bu zakazlarda amal qila olmaysiz — so\'rov ochiq',
              ),
              bg: TzColors.warningContainer,
              fg: TzColors.onWarningContainer,
            ),
          const SizedBox(height: TzSpace.md),
          if (!incoming) ...[
            Text(
              expeditorLabel(
                'Заказов: ${d.orders.length}',
                '${d.orders.length} ta zakaz',
              ),
              style: TzText.labelMd.copyWith(color: TzColors.onSurfaceVariant),
            ),
            const SizedBox(height: TzSpace.md),
          ],
          for (var i = 0; i < d.orders.length; i++) ...[
            if (i > 0) const SizedBox(height: TzSpace.sm),
            incoming
                ? _incomingRow(d.orders[i], visits[d.orders[i].orderId])
                : _lockedRow(d, d.orders[i], visits[d.orders[i].orderId]),
          ],
          if (_error != null) ...[
            const SizedBox(height: TzSpace.md),
            Text(_error!, style: TzText.bodySm.copyWith(color: TzColors.error)),
          ],
        ],
      ),
      bottomNavigationBar: _actions(d, incoming),
    );
  }

  PreferredSizeWidget _header(ShareDetail d, bool incoming) {
    final name = d.counterpartName;
    if (incoming) {
      final picked = _picked?.length ?? 0;
      return ShareHeader(
        title: expeditorLabel('Входящий запрос', 'Kelgan so\'rov'),
        subtitle: name,
        trailing: SharePill(
          expeditorLabel(
            'Выбрано $picked / ${d.orders.length}',
            '$picked / ${d.orders.length} tanlandi',
          ),
          bg: TzColors.surfaceContainer,
          fg: TzColors.onSurfaceVariant,
        ),
      );
    }
    final pill = shareStatusColors(d.status);
    final code = shareRequestCode(d.id);
    return ShareHeader(
      title: expeditorLabel('Запрос #$code', 'So\'rov #$code'),
      subtitle: name.isEmpty
          ? null
          : d.isReceiver
              ? expeditorLabel('Отправитель: $name', 'Yuboruvchi: $name')
              : expeditorLabel('Получатель: $name', 'Qabulchi: $name'),
      trailing: SharePill(shareStatusLabel(d.status), bg: pill.bg, fg: pill.fg),
    );
  }

  String? _itemsLine(Map<String, dynamic>? v, {bool withSum = false}) {
    if (v == null) return null;
    final items = (v['item_count'] as num?)?.toInt();
    final sum = (v['total_sum'] as num?)?.toDouble();
    return [
      if (items != null) expeditorLabel('$items товаров', '$items ta mahsulot'),
      if (withSum && sum != null)
        expeditorLabel('${formatMoneySpaced(sum)} сум',
            '${formatMoneySpaced(sum)} so\'m',),
    ].join(' • ');
  }

  String _clientName(Map<String, dynamic>? v) {
    final n = v?['client_name']?.toString().trim() ?? '';
    return n.isEmpty ? '—' : n;
  }

  Widget _incomingRow(ShareOrderLine o, Map<String, dynamic>? v) {
    final checked = _picked?.contains(o.orderId) ?? false;
    final sum = (v?['total_sum'] as num?)?.toDouble();
    return ShareOrderRow(
      number: shareOrderNumber(v, o.orderId),
      name: _clientName(v),
      subtitle: _itemsLine(v),
      photoUrl: v?['photo_url']?.toString(),
      checked: checked,
      onChanged: _busy
          ? null
          : (on) => setState(() {
                final s = {...?_picked};
                on ? s.add(o.orderId) : s.remove(o.orderId);
                _picked = s;
              }),
      trailing: sum == null ? null : shareAmount(formatMoneySpaced(sum)),
    );
  }

  Widget _lockedRow(ShareDetail d, ShareOrderLine o, Map<String, dynamic>? v) {
    final ({Color bg, Color fg}) c;
    final String label;
    if (_pending.contains(d.status)) {
      c = (bg: TzColors.surfaceContainer, fg: TzColors.onSurfaceVariant);
      label = expeditorLabel('Ожидает', 'Kutilmoqda');
    } else if (o.accepted) {
      c = (bg: TzColors.successContainer, fg: TzColors.onSuccessContainer);
      label = expeditorLabel('Принято', 'Qabul qilindi');
    } else {
      c = (bg: TzColors.errorContainer, fg: TzColors.onErrorContainer);
      label = expeditorLabel('Отклонено', 'Rad etildi');
    }
    return ShareOrderRow(
      number: shareOrderNumber(v, o.orderId),
      name: _clientName(v),
      subtitle: _itemsLine(v, withSum: true),
      photoUrl: v?['photo_url']?.toString(),
      muted: o.locked,
      numberColor:
          o.locked ? TzColors.onSurfaceVariant : TzColors.primary,
      trailing: SharePill(label, bg: c.bg, fg: c.fg),
    );
  }

  Widget? _actions(ShareDetail d, bool incoming) {
    Widget? child;
    if (incoming) {
      final picked = _picked ?? const <int>{};
      child = Row(
        children: [
          Expanded(
            child: ShareButton(
              label: expeditorLabel('Отклонить', 'Rad etish'),
              icon: Icons.close,
              iconSize: 18,
              bg: TzColors.errorContainer,
              fg: TzColors.onErrorContainer,
              textStyle: TzText.labelMd,
              onPressed: _busy ? null : _rejectAll,
            ),
          ),
          const SizedBox(width: TzSpace.sm),
          Expanded(
            flex: 2,
            child: ShareButton(
              label: expeditorLabel('Принять выбранные', 'Tanlanganlarni qabul qilish'),
              icon: Icons.check,
              iconSize: 18,
              textStyle: TzText.labelMd,
              onPressed: _busy || picked.isEmpty
                  ? null
                  : () => _accept(picked.toList()),
            ),
          ),
        ],
      );
    } else if (d.status == 'yuk_kutilmoqda') {
      child = ShareButton(
        label: expeditorLabel('Передача груза и фото', 'Yuk topshirish va foto'),
        expanded: true,
        onPressed: () => context.push('/exp-share/${widget.requestId}/handoff'),
      );
    } else if (d.isReceiver && d.status == 'faol') {
      child = ShareButton(
        label: expeditorLabel('Вернуть оставшиеся', 'Qolganlarni qaytarish'),
        icon: Icons.assignment_return_outlined,
        bg: TzColors.warningContainer,
        fg: TzColors.onWarningContainer,
        expanded: true,
        onPressed: _busy ? null : _openReturn,
      );
    } else if (!d.isReceiver && d.status == 'qaytarish_kutilmoqda') {
      child = ShareButton(
        label: expeditorLabel('Принять возврат', 'Qaytarishni qabul qilish'),
        expanded: true,
        onPressed: _busy ? null : _acceptReturn,
      );
    } else if (!d.isReceiver && d.status == 'rad') {
      child = ShareButton(
        label: expeditorLabel('Отправить снова', 'Qayta yuborish'),
        expanded: true,
        onPressed: () => context.push('/exp-share/create'),
      );
    }
    return child == null ? null : ShareBottomBar(child: child);
  }
}
