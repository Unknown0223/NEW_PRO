import 'package:flutter_test/flutter_test.dart';
import 'package:salesdoc_mobile/core/map/route_map_progress.dart';
import 'package:salesdoc_mobile/core/map/route_map_stop.dart';

RouteMapStop stop(
  int id,
  double lat,
  double lon, {
  bool visited = false,
}) =>
    RouteMapStop(
      clientId: id,
      name: 'C$id',
      latitude: lat,
      longitude: lon,
      visited: visited,
    );

void main() {
  group('resolveRouteMapStopKind', () {
    test('visited wins over next id', () {
      final s = stop(1, 41, 69, visited: true);
      expect(
        resolveRouteMapStopKind(s, nextClientId: 1),
        RouteMapStopKind.visited,
      );
    });

    test('first unvisited is next', () {
      final s = stop(2, 41, 69);
      expect(
        resolveRouteMapStopKind(s, nextClientId: 2),
        RouteMapStopKind.next,
      );
    });

    test('other unvisited is pending', () {
      final s = stop(3, 41, 69);
      expect(
        resolveRouteMapStopKind(s, nextClientId: 2),
        RouteMapStopKind.pending,
      );
    });
  });

  group('routeMapMarkerPalette', () {
    test('visited green, pending and next yellow tones', () {
      expect(routeMapMarkerPalette(RouteMapStopKind.visited).fill, '#22c55e');
      expect(routeMapMarkerPalette(RouteMapStopKind.pending).fill, '#eab308');
      expect(routeMapMarkerPalette(RouteMapStopKind.next).fill, '#f59e0b');
    });
  });

  group('splitRouteProgressSegments', () {
    test('no visits — only remaining from start', () {
      final segs = splitRouteProgressSegments(
        [stop(1, 41.30, 69.20), stop(2, 41.31, 69.21)],
        routeStart: stop(0, 41.29, 69.19),
      );
      expect(segs.done, isEmpty);
      expect(segs.remaining.map((e) => e.clientId).toList(), [0, 1, 2]);
    });

    test('partial visits — green then yellow with bridge', () {
      final segs = splitRouteProgressSegments(
        [
          stop(1, 41.30, 69.20, visited: true),
          stop(2, 41.31, 69.21, visited: true),
          stop(3, 41.32, 69.22),
          stop(4, 41.33, 69.23),
        ],
        routeStart: stop(0, 41.29, 69.19),
      );
      expect(segs.done.map((e) => e.clientId).toList(), [0, 1, 2]);
      // bridge = last visited (2), then pending
      expect(segs.remaining.map((e) => e.clientId).toList(), [2, 3, 4]);
    });

    test('all visited — only done', () {
      final segs = splitRouteProgressSegments(
        [
          stop(1, 41.30, 69.20, visited: true),
          stop(2, 41.31, 69.21, visited: true),
        ],
        routeStart: stop(0, 41.29, 69.19),
      );
      expect(segs.done.map((e) => e.clientId).toList(), [0, 1, 2]);
      expect(segs.remaining, isEmpty);
    });
  });

  group('firstUnvisitedClientId / routeMapStatusVisited', () {
    test('picks first unvisited id', () {
      expect(
        firstUnvisitedClientId([
          stop(1, 1, 1, visited: true),
          stop(5, 1, 1),
          stop(9, 1, 1),
        ]),
        5,
      );
    });

    test('status delivered/returned visited', () {
      expect(routeMapStatusVisited('delivered'), isTrue);
      expect(routeMapStatusVisited('returned'), isTrue);
      expect(routeMapStatusVisited('picking'), isFalse);
    });
  });

  group('buildOrderedRouteMapStops', () {
    test('optimizes from start and keeps visited', () {
      final ordered = buildOrderedRouteMapStops(
        [
          stop(1, 41.40, 69.20),
          stop(2, 41.31, 69.21, visited: true),
          stop(3, 41.32, 69.22),
        ],
        routeStart: stop(0, 41.30, 69.20),
      );
      expect(ordered.map((e) => e.clientId).toList(), [2, 3, 1]);
      expect(ordered.first.visited, isTrue);
      expect(ordered.map((e) => e.orderIndex).toList(), [1, 2, 3]);
    });
  });
}
