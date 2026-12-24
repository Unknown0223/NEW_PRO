import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../agent/orders/order_create_models.dart' show formatMoneySpaced;
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';
import 'expeditor_home_model.dart';
import 'tezyuk_home_header.dart';

String _money(num v) =>
    '${formatMoneySpaced(v.toDouble())} ${expeditorLabel('сум', 'so\'m')}';

const _tabular = [FontFeature.tabularFigures()];

class TezyukNextStopCard extends StatelessWidget {
  final HomeNextStop stop;
  const TezyukNextStopCard({super.key, required this.stop});

  Future<void> _openMaps() async {
    final raw = stop.mapsUrl;
    if (raw == null || raw.isEmpty) return;
    final uri = Uri.tryParse(raw);
    if (uri == null) return;
    await launchUrl(uri, mode: LaunchMode.externalApplication);
  }

  Future<void> _call() async {
    final p = stop.phone?.replaceAll(RegExp(r'[^\d+]'), '');
    if (p == null || p.isEmpty) return;
    await launchUrl(Uri(scheme: 'tel', path: p));
  }

  @override
  Widget build(BuildContext context) {
    final seq = stop.seq;
    final dist = stop.distanceKm;
    final badge = expeditorLabel('Следующий адрес', 'Keyingi manzil');
    return Container(
      padding: const EdgeInsets.all(TzSpace.lg),
      decoration: tzCard().copyWith(boxShadow: tzShadowSm),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Flexible(
                          child: Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 10,
                              vertical: 2,
                            ),
                            decoration: tzPill(TzColors.secondaryContainer),
                            child: Text(
                              seq == null ? badge : '$badge • #$seq',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: TzText.labelSm
                                  .copyWith(color: TzColors.primary),
                            ),
                          ),
                        ),
                        if (dist != null) ...[
                          const SizedBox(width: TzSpace.sm),
                          Text(
                            '${dist.toStringAsFixed(1)} ${expeditorLabel('км', 'km')}',
                            style: TzText.monoSm
                                .copyWith(color: TzColors.onSurfaceVariant),
                          ),
                        ],
                      ],
                    ),
                    const SizedBox(height: TzSpace.xs),
                    Text(stop.clientName, style: TzText.titleLg),
                  ],
                ),
              ),
              const SizedBox(width: TzSpace.sm),
              Container(
                width: 40,
                height: 40,
                decoration: BoxDecoration(
                  color: TzColors.surfaceLow,
                  borderRadius: BorderRadius.circular(TzRadius.md),
                ),
                child: const Icon(
                  Icons.storefront_outlined,
                  color: TzColors.primary,
                  size: 22,
                ),
              ),
            ],
          ),
          const SizedBox(height: TzSpace.md),
          Container(
            padding: const EdgeInsets.all(TzSpace.md),
            decoration: BoxDecoration(
              color: TzColors.surfaceLow,
              borderRadius: BorderRadius.circular(TzRadius.md),
            ),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: _Fact(
                    label: expeditorLabel('Сумма заказа', 'Buyurtma summasi'),
                    value:
                        stop.orderSum == null ? '—' : _money(stop.orderSum!),
                    style: TzText.monoMd,
                  ),
                ),
                const SizedBox(width: TzSpace.sm),
                Expanded(
                  child: _Fact(
                    label: expeditorLabel('Объём груза', 'Yuk hajmi'),
                    value: stop.itemCount == null
                        ? '—'
                        : '${stop.itemCount} ${expeditorLabel('поз.', 'ta mahsulot')}',
                    style: TzText.labelLg.copyWith(fontFeatures: _tabular),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: TzSpace.md),
          Row(
            children: [
              Expanded(
                child: FilledButton.icon(
                  onPressed: stop.mapsUrl == null ? null : _openMaps,
                  style: FilledButton.styleFrom(
                    minimumSize: const Size(0, 44),
                    padding: const EdgeInsets.symmetric(horizontal: 16),
                    textStyle: TzText.labelLg,
                  ),
                  icon: const Icon(Icons.navigation_outlined, size: 20),
                  label: Text(
                    expeditorLabel('Открыть маршрут', 'Yo\'nalishni ochish'),
                  ),
                ),
              ),
              const SizedBox(width: TzSpace.sm),
              TezyukSquareButton(
                tooltip: expeditorLabel(
                  'Позвонить клиенту',
                  'Mijozga qo\'ng\'iroq qilish',
                ),
                icon: Icons.call_outlined,
                onTap: stop.phone == null ? null : _call,
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _Fact extends StatelessWidget {
  final String label;
  final String value;
  final TextStyle style;
  const _Fact({required this.label, required this.value, required this.style});

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label,
          style: TzText.labelSm.copyWith(color: TzColors.onSurfaceVariant),
        ),
        Text(value, style: style),
      ],
    );
  }
}

class TezyukPaymentsCard extends StatelessWidget {
  final HomePaymentsPending pending;
  final VoidCallback onOpen;
  const TezyukPaymentsCard({
    super.key,
    required this.pending,
    required this.onOpen,
  });

  @override
  Widget build(BuildContext context) {
    final bodyStyle = TzText.bodyMd.copyWith(
      color: TzColors.onSurfaceVariant,
      fontFeatures: _tabular,
    );
    final radius = BorderRadius.circular(TzRadius.md);
    return Container(
      padding: const EdgeInsets.all(TzSpace.lg),
      decoration: tzCard(),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(
                Icons.account_balance_wallet_outlined,
                color: TzColors.warning,
                size: 22,
              ),
              const SizedBox(width: TzSpace.sm),
              Expanded(
                child: Text(
                  expeditorLabel('Оплаты', 'To\'lovlar'),
                  style: TzText.titleMd,
                ),
              ),
              if (pending.count > 0)
                Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                  decoration: tzPill(TzColors.warningContainer),
                  child: Text(
                    '${pending.count} ${expeditorLabel('ожидает', 'ta kutilmoqda')}',
                    style: TzText.labelSm.copyWith(
                      color: TzColors.onWarningContainer,
                      fontFeatures: _tabular,
                    ),
                  ),
                ),
            ],
          ),
          const SizedBox(height: TzSpace.md),
          if (pending.count == 0)
            Text(
              expeditorLabel(
                'Нет оплат, ожидающих подтверждения',
                'Tasdiqlanishni kutayotgan to\'lovlar yo\'q',
              ),
              style: bodyStyle,
            )
          else
            Text.rich(
              TextSpan(
                style: bodyStyle,
                children: [
                  TextSpan(
                    text:
                        '${expeditorLabel('Ожидает подтверждения кассира', 'Kassir tasdig\'ini kutmoqda')}: ',
                  ),
                  TextSpan(
                    text: _money(pending.sum),
                    style: const TextStyle(
                      color: TzColors.onSurface,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ],
              ),
            ),
          const SizedBox(height: TzSpace.md),
          Material(
            color: TzColors.surfaceLow,
            shape: RoundedRectangleBorder(
              borderRadius: radius,
              side: const BorderSide(color: TzColors.outlineVariant),
            ),
            child: InkWell(
              onTap: onOpen,
              borderRadius: radius,
              child: ConstrainedBox(
                constraints: const BoxConstraints(
                  minHeight: 44,
                  minWidth: double.infinity,
                ),
                child: Padding(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 16,
                    vertical: 10,
                  ),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Text(
                        expeditorLabel('Смотреть оплаты', 'To\'lovlarni ko\'rish'),
                        style:
                            TzText.labelLg.copyWith(color: TzColors.primary),
                      ),
                      const SizedBox(width: TzSpace.sm),
                      const Icon(
                        Icons.chevron_right,
                        size: 18,
                        color: TzColors.primary,
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
