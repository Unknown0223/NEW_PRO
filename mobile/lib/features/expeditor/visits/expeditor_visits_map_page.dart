import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/gps/gps_tracker.dart';
import '../../../core/map/agent_yandex_map.dart';
import '../../../core/map/route_map_progress.dart';
import '../../../core/map/route_map_stop.dart';
import '../../../core/ui/agent_ui.dart';
import '../../../core/ui/agent_ui_extended.dart';
import '../../../core/utils/client_navigation.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';
import 'expeditor_visits_map_widgets.dart';
import 'tezyuk_visits_chrome.dart';

/// Ekspeditor — vizit/marshrut nuqtalarini ilova ichida Yandex xaritada ko'rsatish.
class ExpeditorVisitsMapPage extends ConsumerStatefulWidget {
  final List<Map<String, dynamic>> rows;
  final String? title;

  const ExpeditorVisitsMapPage({
    super.key,
    required this.rows,
    this.title,
  });

  @override
  ConsumerState<ExpeditorVisitsMapPage> createState() =>
      _ExpeditorVisitsMapPageState();
}

class _ExpeditorVisitsMapPageState
    extends ConsumerState<ExpeditorVisitsMapPage> {
  final _mapKey = GlobalKey<AgentYandexMapState>();

  RouteMapStop? _start;
  RouteMapStop? _selected;
  bool _locating = true;
  late final List<RouteMapStop> _rawStops;
  late List<RouteMapStop> _stops;
  late final Map<int, Map<String, dynamic>> _rowByClient = {
    for (final r in widget.rows)
      if ((r['client_id'] as num?) != null) (r['client_id'] as num).toInt(): r,
  };

  List<RouteMapStop> _buildRawStops() {
    final stops = <RouteMapStop>[];
    for (var i = 0; i < widget.rows.length; i++) {
      final r = widget.rows[i];
      final stop = RouteMapStop(
        clientId: (r['client_id'] as num?)?.toInt(),
        name: r['client_name']?.toString() ?? expeditorLabel('Клиент', 'Mijoz'),
        latitude: (r['latitude'] as num?)?.toDouble() ?? 0,
        longitude: (r['longitude'] as num?)?.toDouble() ?? 0,
        orderIndex: (r['seq'] as num?)?.toInt() ?? i + 1,
        visited: routeMapStatusVisited(r['status']?.toString()),
      );
      if (stop.hasCoords) stops.add(stop);
    }
    return stops;
  }

  void _reorderStops() {
    _stops = buildOrderedRouteMapStops(_rawStops, routeStart: _start);
  }

  RouteMapStop? get _nextStop {
    for (final s in _stops) {
      if (!s.visited) return s;
    }
    return null;
  }

  @override
  void initState() {
    super.initState();
    _rawStops = _buildRawStops();
    _reorderStops();
    WidgetsBinding.instance.addPostFrameCallback((_) => _resolveStart());
  }

  Future<void> _resolveStart() async {
    try {
      final pos =
          await ref.read(gpsTrackerProvider.notifier).getCurrentPosition();
      if (!mounted) return;
      if (pos != null) {
        setState(() {
          _start = RouteMapStop(
            name: expeditorLabel('Вы здесь', 'Siz shu yerdasiz'),
            latitude: pos.latitude,
            longitude: pos.longitude,
          );
          _reorderStops();
        });
      }
    } catch (_) {
    } finally {
      if (mounted) setState(() => _locating = false);
    }
  }

  int get _visitedCount => widget.rows
      .where((r) => routeMapStatusVisited(r['status']?.toString()))
      .length;

  bool _same(RouteMapStop a, RouteMapStop? b) =>
      b != null &&
      a.clientId == b.clientId &&
      a.latitude == b.latitude &&
      a.longitude == b.longitude;

  RouteMapStop? get _currentSelected {
    final sel = _selected;
    if (sel == null) return null;
    for (final s in _stops) {
      if (_same(s, sel)) return s;
    }
    return null;
  }

  void _onStopTap(RouteMapStop stop) => setState(() => _selected = stop);

  Future<void> _route(RouteMapStop stop) async {
    final ok = await openDirectionsToClient(
      latitude: stop.latitude,
      longitude: stop.longitude,
    );
    if (!ok && mounted) {
      showAgentToast(
        context,
        expeditorLabel('Не удалось открыть навигацию', 'Navigatsiyani ochib bo\'lmadi'),
      );
    }
  }

  Widget _stopCard(RouteMapStop stop) {
    final id = stop.clientId;
    final row = id != null ? _rowByClient[id] : null;
    final start = _start;
    return ExpeditorMapStopCard(
      stop: stop,
      row: row,
      isNext: _same(stop, _nextStop),
      distanceKm: start == null
          ? null
          : routeMapDistanceKm(
              start.latitude,
              start.longitude,
              stop.latitude,
              stop.longitude,
            ),
      onDetails:
          id == null ? null : () => context.push('/exp-client/$id', extra: row),
      onRoute: () => _route(stop),
    );
  }

  @override
  Widget build(BuildContext context) {
    final start = _start;
    final hasRoute = _stops.length > 1;
    final selected = _currentSelected ??
        _nextStop ??
        (_stops.isEmpty ? null : _stops.first);
    final total = widget.rows.length;

    return Scaffold(
      backgroundColor: TzColors.background,
      appBar: TzPageHeader(
        leading: TzIconBox(
          icon: Icons.arrow_back,
          tooltip: expeditorLabel('Назад', 'Orqaga'),
          onTap: () => context.pop(),
        ),
        title: widget.title ??
            expeditorLabel('Маршрут на карте', 'Xaritada yo\'nalish'),
        subtitle: tzHeaderSubtitle(
          expeditorLabel(
            'Посещено $_visitedCount/$total • на карте ${_stops.length}',
            'Tashrif $_visitedCount/$total • xaritada ${_stops.length}',
          ),
        ),
        trailing: Material(
          color: TzColors.primary,
          borderRadius: BorderRadius.circular(TzRadius.md),
          child: InkWell(
            onTap: () => context.pop(),
            borderRadius: BorderRadius.circular(TzRadius.md),
            child: SizedBox(
              height: 44,
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 12),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(Icons.list, size: 20, color: TzColors.onPrimary),
                    const SizedBox(width: 6),
                    Text(
                      expeditorLabel('Список', 'Ro\'yxat'),
                      style: TzText.labelMd.copyWith(color: TzColors.onPrimary),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
      body: _stops.isEmpty
          ? AgentEmptyState.fill(
              message: expeditorLabel(
                'Нет точек с координатами',
                'Koordinatali nuqta yo\'q',
              ),
            )
          : Padding(
              padding: const EdgeInsets.all(TzSpace.page),
              child: Container(
                clipBehavior: Clip.antiAlias,
                decoration: BoxDecoration(
                  color: TzColors.surfaceLow,
                  borderRadius: BorderRadius.circular(TzRadius.lg),
                  border: Border.all(color: TzColors.outlineVariant),
                ),
                child: Stack(
                  children: [
                    AgentYandexMap(
                      key: _mapKey,
                      stops: _stops,
                      routeLine: hasRoute ? _stops : null,
                      routeStart: start,
                      drawRoutePolyline: hasRoute,
                      onStopTap: _onStopTap,
                    ),
                    Positioned(
                      left: TzSpace.md,
                      top: TzSpace.md,
                      child: ExpeditorMapSourceChip(locating: _locating),
                    ),
                    Positioned(
                      right: TzSpace.md,
                      top: TzSpace.md,
                      child: Column(
                        children: [
                          ExpeditorMapFab(
                            icon: Icons.add,
                            tooltip: expeditorLabel('Приблизить', 'Yaqinlashtirish'),
                            onTap: () => _mapKey.currentState?.zoomIn(),
                          ),
                          const SizedBox(height: 6),
                          ExpeditorMapFab(
                            icon: Icons.remove,
                            tooltip: expeditorLabel('Отдалить', 'Uzoqlashtirish'),
                            onTap: () => _mapKey.currentState?.zoomOut(),
                          ),
                          const SizedBox(height: 6),
                          ExpeditorMapFab(
                            icon: Icons.my_location,
                            color: TzColors.primary,
                            tooltip: expeditorLabel(
                              'Моё местоположение',
                              'Mening joylashuvim',
                            ),
                            onTap: () =>
                                _mapKey.currentState?.goToUserLocation(),
                          ),
                        ],
                      ),
                    ),
                    if (selected != null)
                      Positioned(
                        left: TzSpace.md,
                        right: TzSpace.md,
                        bottom: TzSpace.md,
                        child: _stopCard(selected),
                      ),
                  ],
                ),
              ),
            ),
    );
  }
}
