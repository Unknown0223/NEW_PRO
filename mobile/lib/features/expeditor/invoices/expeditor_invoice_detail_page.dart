import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../../core/auth/session.dart';
import '../../../core/navigation/pop_or_go_home.dart';
import '../config/expeditor_config_enforcement.dart';
import '../expeditor_providers.dart';
import '../queue/tz_expeditor_header.dart';
import '../queue/tz_expeditor_ui.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';
import 'expeditor_shipment_confirm_flow.dart';

class ExpeditorInvoiceDetailPage extends ConsumerStatefulWidget {
  final String docId;
  const ExpeditorInvoiceDetailPage({super.key, required this.docId});

  @override
  ConsumerState<ExpeditorInvoiceDetailPage> createState() =>
      _ExpeditorInvoiceDetailPageState();
}

class _ExpeditorInvoiceDetailPageState
    extends ConsumerState<ExpeditorInvoiceDetailPage> {
  bool _busy = false;

  Future<void> _confirm(ExpeditorConfigPolicy policy) async {
    await confirmExpeditorShipmentDocument(
      ref: ref,
      context: context,
      docId: widget.docId,
      policy: policy,
      setBusy: (busy) {
        if (mounted) setState(() => _busy = busy);
      },
    );
  }

  String _fmtDateTime(String? raw) {
    if (raw == null || raw.isEmpty) return '—';
    final dt = DateTime.tryParse(raw);
    if (dt == null) return raw;
    return DateFormat('d MMM, HH:mm', expeditorUiLocale()).format(dt.toLocal());
  }

  String _fmtDate(String? raw) {
    if (raw == null || raw.isEmpty) return '—';
    if (raw.length >= 10 && raw.contains('-')) {
      final dt = DateTime.tryParse(
        raw.length == 10 ? '${raw}T00:00:00' : raw,
      );
      if (dt != null) return DateFormat('d MMM, yyyy', expeditorUiLocale()).format(dt);
    }
    final dt = DateTime.tryParse(raw);
    if (dt == null) return raw;
    return DateFormat('d MMM, HH:mm', expeditorUiLocale()).format(dt.toLocal());
  }

  @override
  Widget build(BuildContext context) {
    final policy = ExpeditorConfigPolicy.fromMobileConfig(
      ref.watch(sessionProvider).mobileConfig,
    );
    final detail = ref.watch(expeditorShipmentDetailProvider(widget.docId));
    final isReturnDoc =
        detail.valueOrNull?['doc_type']?.toString() == 'return';

    return Scaffold(
      backgroundColor: TzColors.background,
      appBar: TzPageHeader(
        leading: TzIconButton(
          icon: Icons.arrow_back,
          tooltip: expeditorLabel('Назад', 'Orqaga'),
          onTap: () => popOrGoHome(context),
        ),
        title: expeditorLabel(
          '#${widget.docId} — Детали',
          '#${widget.docId} — Tafsilotlar',
        ),
        subtitle: Text(
          isReturnDoc
              ? expeditorLabel('Возвратная накладная', 'Qaytarish yukxati')
              : expeditorLabel('Отгрузочная накладная', 'Yuklash yukxati'),
          style: TzText.labelSm.copyWith(color: TzColors.onSurfaceVariant),
        ),
      ),
      body: detail.when(
        data: (d) {
          final orders = (d['order_numbers'] as List?)?.cast<String>() ?? [];
          final products = (d['products'] as List?)?.cast<Map>() ?? [];
          final waiting = d['status'] == 'waiting_confirmation';
          final confirmedAt = d['confirmed_at']?.toString();
          final expeditorName = d['expeditor_name']?.toString();

          return Column(
            children: [
              Expanded(
                child: ListView(
                  padding: const EdgeInsets.fromLTRB(
                    TzSpace.page,
                    TzSpace.lg,
                    TzSpace.page,
                    TzSpace.lg,
                  ),
                  children: [
                    _card(
                      child: Column(
                        children: [
                          _infoRow('№', '#${d['id'] ?? '—'}', mono: true),
                          _divider(),
                          _infoRow(
                            expeditorLabel('Статус', 'Holat'),
                            d['expeditor_status']?.toString() ?? '',
                          ),
                          _divider(),
                          _infoRow(
                            expeditorLabel('Склад', 'Ombor'),
                            d['warehouse_name']?.toString() ?? '—',
                          ),
                          _divider(),
                          _infoRow(
                            expeditorLabel('Дата отправки', 'Jo\'natilgan sana'),
                            _fmtDate(d['ship_date']?.toString()),
                          ),
                          if (!waiting) ...[
                            _divider(),
                            _infoRow(
                              expeditorLabel('Дата подтверждения', 'Tasdiqlangan sana'),
                              _fmtDateTime(confirmedAt),
                            ),
                          ],
                          if (orders.isNotEmpty) ...[
                            _divider(),
                            _ordersBlock(orders),
                          ],
                        ],
                      ),
                    ),
                    const SizedBox(height: TzSpace.lg),
                    _sectionTitle(expeditorLabel('Подтверждения', 'Tasdiqlar')),
                    _card(
                      padding: const EdgeInsets.all(TzSpace.md),
                      child: _confirmationRow(
                        waiting: waiting,
                        expeditorName: expeditorName,
                        confirmedAt: confirmedAt,
                      ),
                    ),
                    const SizedBox(height: TzSpace.lg),
                    _sectionTitle(expeditorLabel('Товары', 'Mahsulotlar')),
                    _card(
                      child: Column(
                        children: [
                          for (var i = 0; i < products.length; i++)
                            _productRow(
                              Map<String, dynamic>.from(products[i]),
                              i > 0,
                            ),
                          if (products.isEmpty)
                            Padding(
                              padding: const EdgeInsets.symmetric(vertical: 16),
                              child: Text(
                                expeditorLabel('Нет товаров', 'Mahsulot yo\'q'),
                                style: TzText.bodyMd.copyWith(
                                  color: TzColors.onSurfaceVariant,
                                ),
                              ),
                            ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              if (waiting && d['doc_type'] == 'shipping')
                Container(
                  decoration: const BoxDecoration(
                    color: TzColors.surfaceLowest,
                    border: Border(
                      top: BorderSide(color: TzColors.outlineVariant),
                    ),
                  ),
                  child: SafeArea(
                    top: false,
                    child: Padding(
                      padding: const EdgeInsets.all(TzSpace.lg),
                      child: TzActionButton(
                        minHeight: 48,
                        icon: policy.fingerprintRequired
                            ? Icons.face
                            : Icons.check,
                        label: _busy
                            ? '...'
                            : policy.fingerprintRequired
                                ? expeditorLabel(
                                    'Подтвердить Face ID',
                                    'Face ID bilan tasdiqlash',
                                  )
                                : expeditorLabel('Подтвердить', 'Tasdiqlash'),
                        onTap: _busy ? null : () => _confirm(policy),
                      ),
                    ),
                  ),
                ),
            ],
          );
        },
        loading: () => const Center(
          child: CircularProgressIndicator(color: TzColors.primary),
        ),
        error: (e, _) => Center(
          child: Text(expeditorLabel('Ошибка: $e', 'Xatolik: $e')),
        ),
      ),
    );
  }

  Widget _sectionTitle(String text) => Padding(
        padding: const EdgeInsets.only(bottom: TzSpace.sm),
        child: Text(text, style: TzText.titleMd),
      );

  Widget _card({required Widget child, EdgeInsets? padding}) {
    return Container(
      width: double.infinity,
      padding: padding ?? const EdgeInsets.symmetric(horizontal: TzSpace.lg),
      decoration: tzOutlined(),
      child: child,
    );
  }

  Widget _divider() =>
      const Divider(height: 1, thickness: 1, color: TzColors.outlineVariant);

  Widget _infoRow(String label, String value, {bool mono = false}) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: TzSpace.md),
      child: Row(
        children: [
          Text(
            label,
            style: TzText.bodyMd.copyWith(color: TzColors.onSurfaceVariant),
          ),
          const SizedBox(width: TzSpace.md),
          Expanded(
            child: Text(
              value,
              textAlign: TextAlign.right,
              style: mono
                  ? TzText.monoMd.copyWith(color: TzColors.primary)
                  : TzText.labelLg,
            ),
          ),
        ],
      ),
    );
  }

  Widget _ordersBlock(List<String> orders) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: TzSpace.md),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            expeditorLabel('Заказы', 'Buyurtmalar'),
            style: TzText.bodyMd.copyWith(color: TzColors.onSurfaceVariant),
          ),
          const SizedBox(height: TzSpace.sm),
          Wrap(
            spacing: 6,
            runSpacing: 6,
            children: [
              for (final n in orders)
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 2),
                  decoration: tzPill(TzColors.successContainer),
                  child: Text(
                    n,
                    style: TzText.monoSm.copyWith(
                      color: TzColors.onSuccessContainer,
                    ),
                  ),
                ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _confirmationRow({
    required bool waiting,
    required String? expeditorName,
    required String? confirmedAt,
  }) {
    final who = expeditorName == null || expeditorName.isEmpty
        ? expeditorLabel('Экспедитор', 'Ekspeditor')
        : expeditorName;
    return Row(
      children: [
        Container(
          width: 40,
          height: 40,
          decoration: BoxDecoration(
            color: TzColors.secondaryContainer,
            borderRadius: BorderRadius.circular(TzRadius.md),
          ),
          child: const Icon(
            Icons.local_shipping_outlined,
            color: TzColors.secondary,
            size: 20,
          ),
        ),
        const SizedBox(width: TzSpace.md),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(who, style: TzText.labelLg),
              Text(
                waiting
                    ? expeditorLabel('Ожидание подтверждения', 'Tasdiq kutilmoqda')
                    : expeditorLabel(
                        'Время подтверждения: ${_fmtDateTime(confirmedAt)}',
                        'Tasdiq vaqti: ${_fmtDateTime(confirmedAt)}',
                      ),
                style: TzText.bodySm.copyWith(color: TzColors.onSurfaceVariant),
              ),
            ],
          ),
        ),
        Icon(
          waiting ? Icons.schedule : Icons.check_circle,
          color: waiting ? TzColors.warning : TzColors.success,
        ),
      ],
    );
  }

  Widget _productRow(Map<String, dynamic> m, bool borderTop) {
    final qty = m['qty'];
    final qtyText = qty is num
        ? (qty == qty.truncate() ? qty.toInt().toString() : qty.toString())
        : (qty?.toString() ?? '0');
    final category = m['category']?.toString() ?? '';
    return Column(
      children: [
        if (borderTop) _divider(),
        Padding(
          padding: const EdgeInsets.symmetric(vertical: 10),
          child: Row(
            children: [
              const TzThumbPlaceholder(size: 40),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      m['name']?.toString() ?? '',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TzText.bodyMd,
                    ),
                    if (category.isNotEmpty)
                      Text(
                        category,
                        style: TzText.bodySm.copyWith(
                          color: TzColors.onSurfaceVariant,
                        ),
                      ),
                  ],
                ),
              ),
              const SizedBox(width: TzSpace.sm),
              Text(qtyText, style: TzText.monoMd),
            ],
          ),
        ),
      ],
    );
  }
}
