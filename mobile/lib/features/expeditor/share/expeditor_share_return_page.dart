import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/expeditor_share_api.dart';
import '../../../core/auth/session.dart';
import '../../agent/orders/order_create_models.dart' show formatMoneySpaced;
import '../expeditor_providers.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';
import 'share_models.dart';
import 'share_stitch_widgets.dart';

/// Stitch `ulashish_qolganlarni_qaytarish` — qaytarish so‘rovi butun ulashish uchun.
class ExpeditorShareReturnPage extends ConsumerStatefulWidget {
  final int requestId;
  const ExpeditorShareReturnPage({super.key, required this.requestId});

  @override
  ConsumerState<ExpeditorShareReturnPage> createState() =>
      _ExpeditorShareReturnPageState();
}

class _ExpeditorShareReturnPageState
    extends ConsumerState<ExpeditorShareReturnPage> {
  ShareDetail? _data;
  String? _error;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  Future<void> _load() async {
    try {
      final d = await loadShareDetail(ref, widget.requestId);
      if (!mounted) return;
      setState(() => _data = d);
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = '$e');
    }
  }

  Future<void> _requestReturn() async {
    final slug = ref.read(sessionProvider).tenantSlug ?? '';
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref
          .read(expeditorShareApiProvider)
          .requestReturn(slug, widget.requestId);
      if (!mounted) return;
      Navigator.of(context).pop();
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = '$e');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final d = _data;
    final code = shareRequestCode(widget.requestId);
    final name = d?.counterpartName ?? '';
    final visits = shareVisitIndex(
      ref.watch(expeditorVisitsProvider('active')).valueOrNull ?? const [],
    );
    final orders = d?.orders.where((o) => o.accepted).toList() ?? const [];
    return Scaffold(
      backgroundColor: TzColors.background,
      appBar: ShareHeader(
        title: expeditorLabel('Вернуть оставшиеся', 'Qolganlarni qaytarish'),
        subtitle: name.isEmpty
            ? expeditorLabel('Запрос #$code', 'So\'rov #$code')
            : expeditorLabel('Запрос #$code • $name', 'So\'rov #$code • ${name}ga'),
      ),
      body: d == null && _error == null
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
                ShareBanner(
                  icon: Icons.assignment_return_outlined,
                  text: expeditorLabel(
                    'Вернуть можно только недоставленные заказы. Другая сторона подтвердит возврат.',
                    'Faqat hali yetkazilmagan zakazlarni qaytarishingiz mumkin. Qarshi tomon qaytarishni tasdiqlaydi.',
                  ),
                  bg: TzColors.warningContainer,
                  fg: TzColors.onWarningContainer,
                ),
                const SizedBox(height: TzSpace.md),
                for (var i = 0; i < orders.length; i++) ...[
                  if (i > 0) const SizedBox(height: TzSpace.sm),
                  _row(orders[i], visits[orders[i].orderId]),
                ],
                if (_error != null) ...[
                  const SizedBox(height: TzSpace.md),
                  Text(
                    _error!,
                    style: TzText.bodySm.copyWith(color: TzColors.error),
                  ),
                ],
              ],
            ),
      bottomNavigationBar: ShareBottomBar(
        child: ShareButton(
          label: expeditorLabel('Запрос на возврат', 'Qaytarish so\'rovi'),
          icon: Icons.assignment_return_outlined,
          bg: TzColors.warningContainer,
          fg: TzColors.onWarningContainer,
          expanded: true,
          onPressed: _busy || d == null || d.status != 'faol'
              ? null
              : _requestReturn,
        ),
      ),
    );
  }

  Widget _row(ShareOrderLine o, Map<String, dynamic>? v) {
    final items = (v?['item_count'] as num?)?.toInt();
    final sum = (v?['total_sum'] as num?)?.toDouble();
    final name = v?['client_name']?.toString().trim() ?? '';
    return ShareOrderRow(
      number: shareOrderNumber(v, o.orderId),
      name: name.isEmpty ? '—' : name,
      subtitle: v == null
          ? null
          : [
              if (items != null)
                expeditorLabel('$items товаров', '$items ta mahsulot'),
              expeditorLabel('Не доставлен', 'Yetkazilmagan'),
            ].join(' • '),
      photoUrl: v?['photo_url']?.toString(),
      trailing: sum == null ? null : shareAmount(formatMoneySpaced(sum)),
    );
  }
}
