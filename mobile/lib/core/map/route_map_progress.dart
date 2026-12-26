/// Marshrut progress: marker holati va yashil/sariq chiziq bo‘laklari.
library;

import 'route_map_stop.dart';

enum RouteMapStopKind { visited, next, pending }

/// Tartibdagi birinchi tashrif qilinmagan mijoz — «navbatdagi».
int? firstUnvisitedClientId(List<RouteMapStop> ordered) {
  for (final s in ordered) {
    if (!s.visited && s.clientId != null) return s.clientId;
  }
  return null;
}

RouteMapStopKind resolveRouteMapStopKind(
  RouteMapStop stop, {
  required int? nextClientId,
}) {
  if (stop.visited) return RouteMapStopKind.visited;
  if (nextClientId != null && stop.clientId == nextClientId) {
    return RouteMapStopKind.next;
  }
  return RouteMapStopKind.pending;
}

/// Marker palitrasi — yashil (kirilgan), sariq (kutilayotgan), navbat alohida.
class RouteMapMarkerPalette {
  final String fill;
  final String dark;
  final String kind;

  const RouteMapMarkerPalette({
    required this.fill,
    required this.dark,
    required this.kind,
  });
}

RouteMapMarkerPalette routeMapMarkerPalette(RouteMapStopKind kind) {
  switch (kind) {
    case RouteMapStopKind.visited:
      return const RouteMapMarkerPalette(
        fill: '#22c55e',
        dark: '#15803d',
        kind: 'visited',
      );
    case RouteMapStopKind.next:
      return const RouteMapMarkerPalette(
        fill: '#f59e0b',
        dark: '#b45309',
        kind: 'next',
      );
    case RouteMapStopKind.pending:
      return const RouteMapMarkerPalette(
        fill: '#eab308',
        dark: '#a16207',
        kind: 'pending',
      );
  }
}

/// Yo‘l chizig‘i ranglari.
const routeProgressDoneStroke = '#22c55e';
const routeProgressRemainingStroke = '#eab308';

class RouteProgressSegments {
  final List<RouteMapStop> done;
  final List<RouteMapStop> remaining;

  const RouteProgressSegments({
    required this.done,
    required this.remaining,
  });
}

/// Yashil = start + tashrif qilinganlar; sariq = oxirgi done → qolganlar.
/// Tartib allaqachon optimal/ketma-ket deb olinadi.
RouteProgressSegments splitRouteProgressSegments(
  List<RouteMapStop> orderedStops, {
  RouteMapStop? routeStart,
}) {
  final visited = orderedStops.where((s) => s.visited && s.hasCoords).toList();
  final pending = orderedStops.where((s) => !s.visited && s.hasCoords).toList();
  final start = (routeStart != null && routeStart.hasCoords) ? routeStart : null;

  final done = <RouteMapStop>[
    if (start != null && visited.isNotEmpty) start,
    ...visited,
  ];

  final remaining = <RouteMapStop>[];
  if (pending.isNotEmpty) {
    final bridge = visited.isNotEmpty
        ? visited.last
        : start;
    if (bridge != null) {
      remaining.add(bridge);
    }
    remaining.addAll(pending);
  }

  return RouteProgressSegments(done: done, remaining: remaining);
}

/// Statusdan visited + optimal tartib (GPS start dan).
List<RouteMapStop> buildOrderedRouteMapStops(
  List<RouteMapStop> raw, {
  RouteMapStop? routeStart,
  bool optimize = true,
}) {
  final withCoords = raw.where((s) => s.hasCoords).toList();
  if (!optimize || withCoords.length <= 1) {
    return _reindexKeepVisited(withCoords);
  }
  return optimizeVisitRouteOrder(
    withCoords,
    startLat: routeStart?.latitude,
    startLon: routeStart?.longitude,
  );
}

bool routeMapStatusVisited(String? status) {
  const done = {'delivered', 'returned', 'completed', 'done'};
  return done.contains((status ?? '').toLowerCase().trim());
}

List<RouteMapStop> _reindexKeepVisited(List<RouteMapStop> stops) {
  return [
    for (var i = 0; i < stops.length; i++)
      stops[i].copyWith(orderIndex: i + 1),
  ];
}
