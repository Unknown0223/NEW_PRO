import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/gps/gps_tracker.dart';
import '../../../core/map/agent_yandex_map.dart';
import '../../../core/map/route_map_progress.dart';
import '../../../core/map/route_map_stop.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/ui/agent_ui.dart';
import '../../../core/ui/agent_ui_extended.dart';
import '../../../core/utils/client_navigation.dart';
import 'expeditor_visits_map_widgets.dart';

/// Ekspeditor — vizit/marshrut nuqtalarini ilova ichida Yandex xaritada ko'rsatish.
class ExpeditorVisitsMapPage extends ConsumerStatefulWidget {
  final List<Map<String, dynamic>> rows;
  final String title;

  const ExpeditorVisitsMapPage({
    super.key,
    required this.rows,
    this.title = 'Маршрут на карте',
  });

  @override
  ConsumerState<ExpeditorVisitsMapPage> createState() =>
      _ExpeditorVisitsMapPageState();
}

class _ExpeditorVisitsMapPageState
    extends ConsumerState<ExpeditorVisitsMapPage> {
  final _mapKey = GlobalKey<AgentYandexMapState>();

  RouteMapStop? _start;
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
        name: r['client_name']?.toString() ?? 'Клиент',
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
            name: 'Вы здесь',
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

  int get _visitedCount =>
      widget.rows.where((r) => routeMapStatusVisited(r['status']?.toString())).length;

  void _onStopTap(RouteMapStop stop) {
    final id = stop.clientId;
    final row = id != null ? _rowByClient[id] : null;
    showModalBottomSheet(
      context: context,
      backgroundColor: AppColors.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(18)),
      ),
      builder: (ctx) => ExpeditorMapStopSheet(
        stop: stop,
        row: row,
        onDetails: id == null
            ? null
            : () {
                Navigator.pop(ctx);
                context.push('/exp-client/$id', extra: row);
              },
        onRoute: () async {
          Navigator.pop(ctx);
          final ok = await openDirectionsToClient(
            latitude: stop.latitude,
            longitude: stop.longitude,
          );
          if (!ok && mounted) {
            ScaffoldMessenger.of(context).showSnackBar(
              const SnackBar(content: Text('Не удалось открыть навигацию')),
            );
          }
        },
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final start = _start;
    final hasRoute = _stops.length > 1;

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        title: Text(widget.title, overflow: TextOverflow.ellipsis),
      ),
      body: _stops.isEmpty
          ? AgentEmptyState.fill(message: 'Нет точек с координатами')
          : Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Expanded(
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
                        right: 12,
                        top: 12,
                        child: ExpeditorMapFab(
                          icon: Icons.my_location,
                          onTap: () => _mapKey.currentState?.goToUserLocation(),
                        ),
                      ),
                      if (_locating)
                        const Positioned(
                          left: 12,
                          top: 12,
                          child: ExpeditorMapLocatingChip(),
                        ),
                    ],
                  ),
                ),
                ExpeditorMapStatsBar(
                  visited: _visitedCount,
                  total: widget.rows.length,
                  shown: _stops.length,
                ),
              ],
            ),
    );
  }
}
