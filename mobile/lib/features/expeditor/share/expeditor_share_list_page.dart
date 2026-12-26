import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/api/expeditor_share_api.dart';
import '../../../core/auth/session.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';
import '../shell/expeditor_drawer.dart';
import 'share_models.dart';
import 'share_stitch_widgets.dart';

/// Stitch `ulashish_so_rovlar_ro_yxati`.
class ExpeditorShareListPage extends ConsumerStatefulWidget {
  const ExpeditorShareListPage({super.key});

  @override
  ConsumerState<ExpeditorShareListPage> createState() =>
      _ExpeditorShareListPageState();
}

class _ExpeditorShareListPageState
    extends ConsumerState<ExpeditorShareListPage> {
  String? _error;
  List<ShareRequestSummary> _inbox = const [];
  List<ShareRequestSummary> _outbox = const [];
  bool _loading = true;
  int _tab = 0;
  String _filter = 'all';

  static const _qabulStatuses = {'yuk_kutilmoqda', 'qisman_qabul', 'qabul_qilindi'};

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  Future<void> _load() async {
    final slug = ref.read(sessionProvider).tenantSlug ?? '';
    if (slug.isEmpty) return;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final api = ref.read(expeditorShareApiProvider);
      final inbox = await api.list(slug, box: 'inbox');
      final outbox = await api.list(slug, box: 'outbox');
      if (!mounted) return;
      setState(() {
        _inbox = inbox.map(ShareRequestSummary.fromJson).toList();
        _outbox = outbox.map(ShareRequestSummary.fromJson).toList();
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = '$e';
        _loading = false;
      });
    }
  }

  bool _matches(ShareRequestSummary r) {
    if (_filter == 'all') return true;
    if (_filter == 'yuk_kutilmoqda') return _qabulStatuses.contains(r.status);
    return r.status == _filter;
  }

  List<(String, String)> get _filters => [
        ('all', expeditorLabel('Все', 'Hammasi')),
        ('kutilmoqda', expeditorLabel('Ожидает', 'Kutilmoqda')),
        ('korildi', expeditorLabel('Просмотрено', 'Ko\'rildi')),
        ('yuk_kutilmoqda', expeditorLabel('Принято', 'Qabul qilindi')),
        ('faol', expeditorLabel('Активно', 'Faol')),
        ('rad', expeditorLabel('Отклонено', 'Rad etildi')),
        ('qaytarish_kutilmoqda', expeditorLabel('Возврат', 'Qaytarish')),
      ];

  Widget _chips() => SizedBox(
        height: 30,
        child: ListView.separated(
          scrollDirection: Axis.horizontal,
          itemCount: _filters.length,
          separatorBuilder: (_, __) => const SizedBox(width: TzSpace.xs),
          itemBuilder: (_, i) {
            final (key, label) = _filters[i];
            final on = key == _filter;
            return GestureDetector(
              onTap: () => setState(() => _filter = key),
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                decoration: BoxDecoration(
                  color: on ? TzColors.primary : TzColors.surfaceLowest,
                  borderRadius: BorderRadius.circular(TzRadius.full),
                  border: on ? null : Border.all(color: TzColors.outlineVariant),
                ),
                child: Text(
                  label,
                  style: TzText.labelSm.copyWith(
                    color: on ? TzColors.onPrimary : TzColors.onSurfaceVariant,
                  ),
                ),
              ),
            );
          },
        ),
      );

  String _date(DateTime? d) {
    if (d == null) return '';
    String two(int v) => v.toString().padLeft(2, '0');
    return '${two(d.day)}.${two(d.month)}, ${two(d.hour)}:${two(d.minute)}';
  }

  String _footer(ShareRequestSummary r, {required bool inbox}) {
    final parts = ['${r.orderCount} ${expeditorLabel('заказ(ов)', 'ta zakaz')}'];
    final rejected = r.orderCount - r.acceptedCount;
    if (r.acceptedCount > 0 && rejected > 0) {
      parts.add(expeditorLabel(
        '${r.acceptedCount} принято / $rejected откл.',
        '${r.acceptedCount} qabul / $rejected rad',
      ),);
    }
    if (!inbox && r.status == 'rad') {
      parts.add(expeditorLabel('Отправить снова', 'Qayta yuborish'));
    }
    return parts.join(' • ');
  }

  ({Color bg, Color fg, Color? border}) _openStyle(String status) {
    switch (status) {
      case 'kutilmoqda':
      case 'korildi':
        return (bg: TzColors.primary, fg: TzColors.onPrimary, border: null);
      case 'yuk_kutilmoqda':
        return (
          bg: TzColors.tertiaryContainer,
          fg: TzColors.onTertiaryContainer,
          border: null
        );
      case 'qaytarish_kutilmoqda':
        return (
          bg: TzColors.warningContainer,
          fg: TzColors.onWarningContainer,
          border: null
        );
      case 'rad':
        return (
          bg: TzColors.surfaceLow,
          fg: TzColors.error,
          border: TzColors.outlineVariant
        );
      default:
        return (
          bg: TzColors.surfaceLow,
          fg: TzColors.primary,
          border: TzColors.outlineVariant
        );
    }
  }

  Widget _card(ShareRequestSummary r, {required bool inbox}) {
    final pill = shareStatusColors(r.status);
    final open = _openStyle(r.status);
    final date = _date(r.createdAt);
    void go() => context.push('/exp-share/${r.id}');
    return Material(
      color: TzColors.surfaceLowest,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(TzRadius.lg),
        side: const BorderSide(color: TzColors.outlineVariant),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: go,
        child: Padding(
          padding: const EdgeInsets.all(TzSpace.lg),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(r.counterpartLabel(inbox: inbox),
                            style: TzText.titleMd,),
                        if (date.isNotEmpty)
                          Text(
                            date,
                            style: TzText.bodySm
                                .copyWith(color: TzColors.onSurfaceVariant),
                          ),
                      ],
                    ),
                  ),
                  const SizedBox(width: TzSpace.sm),
                  SharePill(shareStatusLabel(r.status), bg: pill.bg, fg: pill.fg),
                ],
              ),
              const SizedBox(height: TzSpace.sm),
              Container(
                padding: const EdgeInsets.only(top: TzSpace.sm),
                decoration: const BoxDecoration(
                  border: Border(top: BorderSide(color: TzColors.outlineVariant)),
                ),
                child: Row(
                  children: [
                    Expanded(
                      child: Text(_footer(r, inbox: inbox), style: TzText.labelMd),
                    ),
                    ShareButton(
                      label: expeditorLabel('Открыть', 'Ochish'),
                      onPressed: go,
                      bg: open.bg,
                      fg: open.fg,
                      border: open.border,
                      height: 30,
                      textStyle: TzText.labelSm,
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _empty() => Container(
        padding: const EdgeInsets.all(TzSpace.xl),
        decoration: shareCard(),
        child: Column(
          children: [
            const Icon(Icons.inbox_outlined, size: 40, color: TzColors.outline),
            const SizedBox(height: TzSpace.md),
            Text(
              expeditorLabel('Запросов пока нет', 'Hali so\'rov yo\'q'),
              style: TzText.titleMd,
            ),
            const SizedBox(height: TzSpace.md),
            ShareButton(
              label: expeditorLabel('Новый запрос', 'Yangi so\'rov'),
              onPressed: () => context.push('/exp-share/create'),
              height: 44,
              textStyle: TzText.labelMd,
            ),
          ],
        ),
      );

  @override
  Widget build(BuildContext context) {
    final inbox = _tab == 0;
    final rows = (inbox ? _inbox : _outbox).where(_matches).toList();
    return Scaffold(
      backgroundColor: TzColors.background,
      drawer: const ExpeditorDrawer(),
      appBar: ShareHeader(
        title: expeditorLabel('Передачи', 'Ulashish'),
        trailing: ShareButton(
          label: expeditorLabel('Новый запрос', 'Yangi so\'rov'),
          icon: Icons.add,
          iconSize: 18,
          onPressed: () => context.push('/exp-share/create'),
          height: 44,
          textStyle: TzText.labelMd,
        ),
      ),
      body: RefreshIndicator(
        color: TzColors.primary,
        onRefresh: _load,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(
            TzSpace.page,
            TzSpace.lg,
            TzSpace.page,
            TzSpace.xl,
          ),
          children: [
            ShareSegmented(
              labels: [
                expeditorLabel('Входящие (${_inbox.length})',
                    'Kelganlar (${_inbox.length})',),
                expeditorLabel('Отправленные (${_outbox.length})',
                    'Yuborganlar (${_outbox.length})',),
              ],
              index: _tab,
              onChanged: (i) => setState(() => _tab = i),
            ),
            const SizedBox(height: TzSpace.md),
            _chips(),
            const SizedBox(height: TzSpace.md),
            if (_loading)
              const Padding(
                padding: EdgeInsets.all(TzSpace.xl),
                child: Center(
                  child: CircularProgressIndicator(color: TzColors.primary),
                ),
              )
            else if (_error != null)
              ShareBanner(
                icon: Icons.error_outline,
                text: _error!,
                bg: TzColors.errorContainer,
                fg: TzColors.onErrorContainer,
              )
            else if (rows.isEmpty)
              _empty()
            else
              for (var i = 0; i < rows.length; i++) ...[
                if (i > 0) const SizedBox(height: TzSpace.md),
                _card(rows[i], inbox: inbox),
              ],
          ],
        ),
      ),
    );
  }
}
