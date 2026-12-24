import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/gps/gps_tracker.dart';
import '../../../core/map/agent_yandex_map.dart';
import '../../../core/map/route_map_stop.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';
import 'expeditor_visits_map_widgets.dart';
import 'tezyuk_visits_chrome.dart';

/// Ekspeditor — mijozgacha ilova ichida Yandex marshrut (GPS → mijoz nuqtasi).
class ExpeditorClientMapPage extends ConsumerStatefulWidget {
  final String clientName;
  final double latitude;
  final double longitude;

  const ExpeditorClientMapPage({
    super.key,
    required this.clientName,
    required this.latitude,
    required this.longitude,
  });

  @override
  ConsumerState<ExpeditorClientMapPage> createState() =>
      _ExpeditorClientMapPageState();
}

class _ExpeditorClientMapPageState
    extends ConsumerState<ExpeditorClientMapPage> {
  final _mapKey = GlobalKey<AgentYandexMapState>();

  RouteMapStop? _start;
  bool _locating = true;

  RouteMapStop get _clientStop => RouteMapStop(
        name: widget.clientName,
        latitude: widget.latitude,
        longitude: widget.longitude,
      );

  @override
  void initState() {
    super.initState();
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
        });
      }
    } catch (_) {
    } finally {
      if (mounted) setState(() => _locating = false);
    }
  }

  String _distanceLabel() {
    final start = _start;
    if (start == null) return '';
    final km = routeMapDistanceKm(
      start.latitude,
      start.longitude,
      widget.latitude,
      widget.longitude,
    );
    if (km < 1) {
      final m = (km * 1000).round();
      return expeditorLabel('≈ $m м', '≈ $m m');
    }
    final v = km.toStringAsFixed(1);
    return expeditorLabel('≈ $v км', '≈ $v km');
  }

  @override
  Widget build(BuildContext context) {
    final start = _start;
    final hasRoute = start != null;
    final status = _locating
        ? expeditorLabel('Определяем геолокацию…', 'Geolokatsiya aniqlanmoqda…')
        : hasRoute
            ? expeditorLabel(
                'Маршрут до клиента ${_distanceLabel()}',
                'Mijozgacha yo\'nalish ${_distanceLabel()}',
              )
            : expeditorLabel(
                'Геолокация недоступна — показана точка клиента',
                'Geolokatsiya yo\'q — mijoz nuqtasi ko\'rsatildi',
              );

    return Scaffold(
      backgroundColor: TzColors.background,
      appBar: TzPageHeader(
        leading: TzIconBox(
          icon: Icons.arrow_back,
          tooltip: expeditorLabel('Назад', 'Orqaga'),
          onTap: () => context.pop(),
        ),
        title: widget.clientName,
        subtitle: tzHeaderSubtitle(status),
      ),
      body: Padding(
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
                stops: [_clientStop],
                routeLine: hasRoute ? [_clientStop] : null,
                routeStart: start,
                drawRoutePolyline: hasRoute,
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
                      onTap: () => _mapKey.currentState?.goToUserLocation(),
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
}
