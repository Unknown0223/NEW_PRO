import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/navigation/pop_or_go_home.dart';
import '../../../core/ui/agent_ui_extended.dart';
import '../../../core/ui/client_photo_thumb.dart';
import '../../agent/orders/order_create_models.dart' show formatMoneySpaced;
import '../expeditor_providers.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';
import '../shell/expeditor_drawer.dart';
import 'expeditor_unfinished_labels.pure.dart';
import 'tezyuk_visits_chrome.dart';

/// Stitch `chornoviklar_tugallanmaganlar`.
class ExpeditorUnfinishedPage extends ConsumerWidget {
  const ExpeditorUnfinishedPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final orders = ref.watch(expeditorVisitsProvider('unfinished'));
    final uz = expeditorUiLocale() == 'uz';
    final count = orders.valueOrNull?.length;
    Future<void> refresh() async =>
        ref.invalidate(expeditorVisitsProvider('unfinished'));

    return Scaffold(
      backgroundColor: TzColors.background,
      drawer: const ExpeditorDrawer(),
      appBar: TzPageHeader(
        leading: TzIconBox(
          icon: Icons.arrow_back,
          tooltip: MaterialLocalizations.of(context).backButtonTooltip,
          onTap: () => popOrGoHome(context),
        ),
        title: expeditorLabel('Черновики', 'Chornoviklar'),
        subtitle: tzHeaderSubtitle(
          expeditorLabel(
            'Незавершённые с прошлых дней',
            'Avvalgi kunlardan tugallanmaganlar',
          ),
        ),
        trailing: count == null
            ? null
            : TzStatusPill(
                text: expeditorLabel('$count активных', '$count ta faol'),
                background: TzColors.warningContainer,
                foreground: TzColors.onWarningContainer,
                padding:
                    const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
              ),
      ),
      body: orders.when(
        loading: () => const Center(
          child: CircularProgressIndicator(color: TzColors.primary),
        ),
        error: (e, _) => Center(
          child: Text(
            expeditorLabel('Ошибка: $e', 'Xatolik: $e'),
            style: TzText.bodyMd.copyWith(color: TzColors.onSurfaceVariant),
          ),
        ),
        data: (rows) {
          return RefreshIndicator(
            color: TzColors.primary,
            onRefresh: refresh,
            child: ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              padding: const EdgeInsets.fromLTRB(
                TzSpace.page,
                TzSpace.lg,
                TzSpace.page,
                40,
              ),
              children: [
                const _InfoBanner(),
                if (rows.isEmpty)
                  SizedBox(
                    height: MediaQuery.sizeOf(context).height * 0.5,
                    child: AgentEmptyState.fill(
                      message: expeditorLabel(
                        'Незавершённых заказов нет',
                        'Tugallanmagan buyurtma yo\'q',
                      ),
                    ),
                  ),
                for (final r in rows) ...[
                  const SizedBox(height: TzSpace.lg),
                  _UnfinishedCard(
                    row: r,
                    uz: uz,
                    onOpen: () => _open(context, r),
                  ),
                ],
              ],
            ),
          );
        },
      ),
    );
  }

  void _open(BuildContext context, Map<String, dynamic> row) {
    final clientId = row['client_id'] as int?;
    if (clientId == null) return;
    context.push('/exp-client/$clientId', extra: {...row});
  }
}

class _InfoBanner extends StatelessWidget {
  const _InfoBanner();

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(TzSpace.md),
      decoration: BoxDecoration(
        color: TzColors.secondaryContainer,
        borderRadius: BorderRadius.circular(TzRadius.lg),
        border: Border.all(color: TzColors.outlineVariant),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Icon(Icons.history, size: 22, color: TzColors.secondary),
          const SizedBox(width: TzSpace.md),
          Expanded(
            child: Text(
              expeditorLabel(
                'Заказы, начатые в прошлые дни и не завершённые. Если смените статус, система запишет сегодняшнюю дату.',
                'Avvalgi kunlarda boshlanib yakunlanmagan buyurtmalar. Holatni o\'zgartirsangiz, tizimda bugungi sana bilan qayd etiladi.',
              ),
              style:
                  TzText.bodySm.copyWith(color: TzColors.onSecondaryContainer),
            ),
          ),
        ],
      ),
    );
  }
}

class _UnfinishedCard extends StatelessWidget {
  final Map<String, dynamic> row;
  final bool uz;
  final VoidCallback onOpen;

  const _UnfinishedCard({
    required this.row,
    required this.uz,
    required this.onOpen,
  });

  @override
  Widget build(BuildContext context) {
    final name = row['client_name']?.toString() ?? '—';
    final orderNum = row['order_number']?.toString();
    final itemCount = (row['item_count'] as num?)?.toInt();
    final when = unfinishedWhenLabel(
      row['created_at']?.toString(),
      today: DateTime.now(),
      uz: uz,
    );
    final orderSum = (row['total_sum'] as num?)?.toDouble() ?? 0;
    final status = row['status']?.toString() ?? '';
    final picking = status.trim().toLowerCase() == 'picking';
    final meta = [
      if (when.isNotEmpty) when,
      if (itemCount != null)
        expeditorLabel('$itemCount товаров', '$itemCount ta mahsulot'),
    ].join(' • ');

    return Material(
      color: TzColors.surfaceLowest,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(TzRadius.lg),
        side: const BorderSide(color: TzColors.outlineVariant),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onOpen,
        child: Padding(
          padding: const EdgeInsets.all(TzSpace.lg),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Container(
                    margin: const EdgeInsets.only(top: 2),
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(TzRadius.md),
                      border: Border.all(color: TzColors.outlineVariant),
                    ),
                    child: ClientPhotoThumb(
                      source: row['photo_url']?.toString(),
                      size: 42,
                      radius: TzRadius.md - 1,
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            if (orderNum != null) ...[
                              Text(
                                '#$orderNum',
                                style: TzText.monoSm
                                    .copyWith(color: TzColors.primary),
                              ),
                              const SizedBox(width: TzSpace.sm),
                            ],
                            Flexible(
                              child: TzStatusPill(
                                text: unfinishedStatusLabel(status, uz: uz),
                                background: picking
                                    ? TzColors.warningContainer
                                    : TzColors.secondaryContainer,
                                foreground: picking
                                    ? TzColors.onWarningContainer
                                    : TzColors.onSecondaryContainer,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: TzSpace.xs),
                        Text(
                          name,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TzText.titleLg,
                        ),
                        if (meta.isNotEmpty) ...[
                          const SizedBox(height: TzSpace.xs),
                          Text(
                            meta,
                            style: TzText.bodySm
                                .copyWith(color: TzColors.onSurfaceVariant),
                          ),
                        ],
                      ],
                    ),
                  ),
                  const SizedBox(width: TzSpace.sm),
                  Text(formatMoneySpaced(orderSum), style: TzText.monoMd),
                ],
              ),
              const SizedBox(height: TzSpace.md),
              Row(
                children: [
                  Expanded(
                    child: TzActionButton(
                      label: expeditorLabel('Доставлено', 'Yetkazildi'),
                      textStyle: TzText.labelMd,
                      onTap: onOpen,
                    ),
                  ),
                  const SizedBox(width: TzSpace.sm),
                  Expanded(
                    child: TzActionButton(
                      label: expeditorLabel('Возврат', 'Qaytarish'),
                      textStyle: TzText.labelMd,
                      onTap: onOpen,
                      background: TzColors.surfaceLow,
                      foreground: TzColors.error,
                      border: const BorderSide(color: TzColors.outlineVariant),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}
