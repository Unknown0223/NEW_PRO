import 'dart:convert';

import 'route_map_progress.dart';
import 'route_map_stop.dart';

Map<String, dynamic> encodeYandexMapStop(
  RouteMapStop s, {
  bool isStart = false,
  bool isEnd = false,
  RouteMapStopKind? kind,
}) {
  final resolved = kind ??
      resolveRouteMapStopKind(s, nextClientId: null);
  return {
    'id': s.clientId,
    'name': s.name,
    'lat': s.latitude,
    'lon': s.longitude,
    'order': s.orderIndex,
    'visited': s.visited,
    'kind': resolved.name,
    if (isStart) 'isStart': true,
    if (isEnd) 'isEnd': true,
  };
}

List<Map<String, dynamic>> _encodeRoutePoints(List<RouteMapStop> points) {
  return [
    for (var i = 0; i < points.length; i++)
      encodeYandexMapStop(
        points[i],
        isStart: i == 0,
        isEnd: i == points.length - 1 && points.length > 1,
      ),
  ];
}

/// Xarita HTML va JS yangilash uchun umumiy ma'lumot.
class YandexMapRuntimeData {
  final String stopsJson;
  final String doneRouteJson;
  final String remainingRouteJson;
  final bool drawLine;
  final bool needRouter;
  final int markerBatch;
  final int maxRoutePoints;

  const YandexMapRuntimeData({
    required this.stopsJson,
    required this.doneRouteJson,
    required this.remainingRouteJson,
    required this.drawLine,
    required this.needRouter,
    required this.markerBatch,
    required this.maxRoutePoints,
  });

  /// FitBounds / eski testlar uchun — ikkala chiziq birlashmasi.
  String get routeJson {
    final done = jsonDecode(doneRouteJson) as List<dynamic>;
    final rem = jsonDecode(remainingRouteJson) as List<dynamic>;
    return jsonEncode([...done, ...rem]);
  }
}

YandexMapRuntimeData computeYandexMapRuntimeData({
  required List<RouteMapStop> stops,
  List<RouteMapStop>? routeLine,
  RouteMapStop? routeStart,
  bool drawRoutePolyline = true,
}) {
  final visits = routeLine ?? [];
  final nextId = firstUnvisitedClientId(visits.isNotEmpty ? visits : stops);
  final stopsJson = jsonEncode([
    for (final s in stops)
      encodeYandexMapStop(
        s,
        kind: resolveRouteMapStopKind(s, nextClientId: nextId),
      ),
  ]);

  final segs = splitRouteProgressSegments(visits, routeStart: routeStart);
  final doneRoad = sampleRoutePointsForRouting(segs.done);
  final remRoad = sampleRoutePointsForRouting(segs.remaining);
  final doneRouteJson = jsonEncode(_encodeRoutePoints(doneRoad));
  final remainingRouteJson = jsonEncode(_encodeRoutePoints(remRoad));

  final drawLine = drawRoutePolyline &&
      (doneRoad.length > 1 || remRoad.length > 1);
  final routeCount = doneRoad.length + remRoad.length;
  final stopCount = stops.length;
  return YandexMapRuntimeData(
    stopsJson: stopsJson,
    doneRouteJson: doneRouteJson,
    remainingRouteJson: remainingRouteJson,
    drawLine: drawLine,
    needRouter: drawLine,
    markerBatch: stopCount > 100 ? 40 : (stopCount > 50 ? 48 : stopCount),
    maxRoutePoints: routeCount,
  );
}

/// WebView tayyor bo‘lganda to‘liq qayta yuklamasdan markerlarni yangilash.
String yandexMapUpdateJs(YandexMapRuntimeData data) =>
    'window.applyMapData&&window.applyMapData(${data.stopsJson},${data.doneRouteJson},${data.remainingRouteJson},${data.drawLine ? 'true' : 'false'});';

/// Web panel bilan bir xil: kalit bo'lmasa `api-maps.yandex.ru/2.1/?lang=ru_RU`.
String buildYandexWebMapHtml({
  required List<RouteMapStop> stops,
  List<RouteMapStop>? routeLine,
  RouteMapStop? routeStart,
  String? apiKey,
  bool drawRoutePolyline = true,
}) {
  final key = apiKey?.trim();
  final useKey = key != null && key.isNotEmpty && key != 'undefined' && key != 'null' && key.length >= 10;
  final scriptUrl = useKey
      ? 'https://api-maps.yandex.ru/2.1/?apikey=${Uri.encodeComponent(key)}&lang=ru_RU'
      : 'https://api-maps.yandex.ru/2.1/?lang=ru_RU';

  final runtime = computeYandexMapRuntimeData(
    stops: stops,
    routeLine: routeLine,
    routeStart: routeStart,
    drawRoutePolyline: drawRoutePolyline,
  );
  final stopsJson = runtime.stopsJson;
  final doneRouteJson = runtime.doneRouteJson;
  final remainingRouteJson = runtime.remainingRouteJson;
  final drawLine = runtime.drawLine;
  final maxRoutePoints = runtime.maxRoutePoints;
  final markerBatch = runtime.markerBatch;
  final needRouter = runtime.needRouter;
  final useApiKeyJs = useKey ? 'true' : 'false';
  // MultiRoute bo‘laklari: ketma-ket kichik kesmalar (kamroq aylanma).
  const routeStep = 4;
  const doneStroke = routeProgressDoneStroke;
  const remStroke = routeProgressRemainingStroke;
  final visitedPal = routeMapMarkerPalette(RouteMapStopKind.visited);
  final nextPal = routeMapMarkerPalette(RouteMapStopKind.next);
  final pendingPal = routeMapMarkerPalette(RouteMapStopKind.pending);
  final markerPaletteJson = jsonEncode({
    'visited': {'fill': visitedPal.fill, 'dark': visitedPal.dark},
    'next': {'fill': nextPal.fill, 'dark': nextPal.dark},
    'pending': {'fill': pendingPal.fill, 'dark': pendingPal.dark},
  });

  return '''
<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <script src="$scriptUrl" type="text/javascript"></script>
  <style>
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; background: #edf3f7; }
    #map { width: 100%; height: 100%; }
    #err { display: none; position: absolute; inset: 0; align-items: center; justify-content: center;
           padding: 24px; text-align: center; font-family: system-ui, sans-serif; color: #64748b; background: #edf3f7; }
  </style>
</head>
<body>
  <div id="map"></div>
  <div id="err">Yandex xarita yuklanmadi. Internetni tekshiring.</div>
  <script>
    var STOPS = $stopsJson;
    var DONE_ROUTE = $doneRouteJson;
    var REMAINING_ROUTE = $remainingRouteJson;
    var USE_API_KEY = $useApiKeyJs;
    var DRAW_LINE = ${drawLine ? 'true' : 'false'};
    var NEED_ROUTER = ${needRouter ? 'true' : 'false'};
    var MAX_ROUTE_POINTS = $maxRoutePoints;
    var MARKER_BATCH = $markerBatch;
    var DONE_STROKE = '$doneStroke';
    var REM_STROKE = '$remStroke';
    var MARKER_PALETTE = $markerPaletteJson;
    var map = null;
    var clusterer = null;
    var routeLines = [];
    var endpointMarkers = [];
    var userLocationPm = null;
    var ICON_CACHE = {};
    var routeBuildToken = 0;

    function userLocationSvg() {
      var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48">' +
        '<circle cx="24" cy="24" r="18" fill="#3b82f6" fill-opacity="0.18"/>' +
        '<circle cx="24" cy="24" r="10" fill="#2563eb" stroke="#ffffff" stroke-width="3"/>' +
        '<circle cx="24" cy="24" r="4" fill="#ffffff"/>' +
        '</svg>';
      return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    }

    window.setUserLocation = function(lat, lon, pan) {
      if (!map || lat == null || lon == null) return;
      if (userLocationPm) {
        userLocationPm.geometry.setCoordinates([lat, lon]);
      } else {
        userLocationPm = new ymaps.Placemark([lat, lon], {
          hintContent: 'Вы здесь',
          balloonContent: '<b>Вы здесь</b>'
        }, {
          iconLayout: 'default#image',
          iconImageHref: userLocationSvg(),
          iconImageSize: [48, 48],
          iconImageOffset: [-24, -24],
          zIndex: 1000
        });
        map.geoObjects.add(userLocationPm);
      }
      if (pan) {
        map.setCenter([lat, lon], Math.max(map.getZoom(), 15), { duration: 280 });
      }
    };

    function showErr(reason) {
      document.getElementById('map').style.display = 'none';
      document.getElementById('err').style.display = 'flex';
      if (window.MapReady) MapReady.postMessage('error:' + (reason || 'unknown'));
    }

    function allRoutePts() {
      return DONE_ROUTE.concat(REMAINING_ROUTE);
    }

    function allCoords() {
      var pts = STOPS.slice();
      allRoutePts().forEach(function(r) {
        if (!pts.some(function(p) { return p.lat === r.lat && p.lon === r.lon; })) pts.push(r);
      });
      if (userLocationPm) {
        var c = userLocationPm.geometry.getCoordinates();
        pts.push({ lat: c[0], lon: c[1] });
      }
      return pts;
    }

    function fitBounds() {
      var pts = allCoords();
      if (!map || !pts.length) return;
      if (pts.length === 1) {
        map.setCenter([pts[0].lat, pts[0].lon], 15);
        return;
      }
      var lats = pts.map(function(s) { return s.lat; });
      var lons = pts.map(function(s) { return s.lon; });
      map.setBounds([
        [Math.min.apply(null, lats), Math.min.apply(null, lons)],
        [Math.max.apply(null, lats), Math.max.apply(null, lons)]
      ], { checkZoomRange: true, zoomMargin: [56, 56, 140, 56] });
    }

    function markerKind(s) {
      if (s.kind === 'visited' || s.kind === 'next' || s.kind === 'pending') return s.kind;
      return s.visited ? 'visited' : 'pending';
    }

    function clientMarkerPalette(kind) {
      return MARKER_PALETTE[kind] || MARKER_PALETTE.pending;
    }

    function clientMarkerSvg(kind, order) {
      var p = clientMarkerPalette(kind);
      var f = p.fill;
      var d = p.dark;
      var isNext = kind === 'next';
      var size = isNext ? 56 : 44;
      var cy = isNext ? 22 : 18;
      var r = isNext ? 16 : 13;
      var tipY = size - 4;
      var label = order ? String(order) : '';
      var fontSize = label.length > 1 ? 12 : 14;
      var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + size + '" height="' + tipY + '" viewBox="0 0 ' + size + ' ' + tipY + '">' +
        '<ellipse cx="' + (size/2) + '" cy="' + (tipY-2) + '" rx="7" ry="2.2" fill="#13202b" opacity="0.14"/>' +
        '<path fill="' + f + '" stroke="' + d + '" stroke-width="1.4" stroke-linejoin="round" d="M' + (size/2) + ' ' + tipY + ' L' + (size/2-9) + ' ' + (cy+r-2) + 'h18Z"/>' +
        '<circle cx="' + (size/2) + '" cy="' + cy + '" r="' + r + '" fill="' + f + '" stroke="' + d + '" stroke-width="1.6"/>' +
        (isNext ? '<circle cx="' + (size/2) + '" cy="' + cy + '" r="' + (r+3) + '" fill="none" stroke="' + d + '" stroke-width="2" opacity="0.55"/>' : '') +
        (label ? '<text x="' + (size/2) + '" y="' + (cy+5) + '" text-anchor="middle" font-family="system-ui,sans-serif" font-size="' + fontSize + '" font-weight="700" fill="#ffffff">' + label + '</text>' : '') +
        '</svg>';
      return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    }

    function cachedIconHref(kind, order) {
      var key = kind + ':' + (order || 0);
      if (!ICON_CACHE[key]) ICON_CACHE[key] = clientMarkerSvg(kind, order);
      return ICON_CACHE[key];
    }

    function clientMarkerOptions(s) {
      var kind = markerKind(s);
      var size = kind === 'next' ? 56 : 44;
      var tipY = size - 4;
      return {
        iconLayout: 'default#image',
        iconImageHref: cachedIconHref(kind, s.order),
        iconImageSize: [size, tipY],
        iconImageOffset: [-size/2, -tipY],
        zIndex: kind === 'next' ? 650 : (kind === 'visited' ? 500 : 550)
      };
    }

    function clearRouteGraphics() {
      routeBuildToken++;
      routeLines.forEach(function(r) { try { map.geoObjects.remove(r); } catch (e) {} });
      routeLines = [];
      endpointMarkers.forEach(function(m) { try { map.geoObjects.remove(m); } catch (e) {} });
      endpointMarkers = [];
    }

    function hasMultiRouter() {
      return !!(ymaps.multiRouter && ymaps.multiRouter.MultiRoute);
    }

    function addStraightBackbone(pts, stroke) {
      var coords = pts.map(function(s) { return [s.lat, s.lon]; });
      var backbone = new ymaps.Polyline(coords, {}, {
        strokeColor: stroke || '#94a3b8',
        strokeWidth: 5,
        strokeOpacity: 0.55,
        strokeStyle: 'dash'
      });
      map.geoObjects.add(backbone);
      routeLines.push(backbone);
      return backbone;
    }

    function addRouteLine() {
      if (!map || !DRAW_LINE) return;
      clearRouteGraphics();
      var donePts = DONE_ROUTE.slice();
      var remPts = REMAINING_ROUTE.slice();
      if (donePts.length >= 2) drawProgressSegment(donePts, DONE_STROKE);
      if (remPts.length >= 2) drawProgressSegment(remPts, REM_STROKE);
      var ends = remPts.length ? remPts : donePts;
      if (ends.length) addRouteEndpointMarkers(ends);
    }

    function drawProgressSegment(pts, stroke) {
      if (!hasMultiRouter()) {
        addStraightBackbone(pts, stroke);
        return;
      }
      var backbone = addStraightBackbone(pts, stroke);
      buildRoadRoute(pts, backbone, stroke);
    }

    function buildRoadRoute(pts, backbone, stroke) {
      if (!map || pts.length < 2 || !hasMultiRouter()) return;
      var STEP = $routeStep;
      var token = routeBuildToken;
      var succeeded = 0;
      var color = stroke || DONE_STROKE;

      function removeBackbone() {
        if (!backbone) return;
        var idx = routeLines.indexOf(backbone);
        if (idx >= 0) {
          try { map.geoObjects.remove(backbone); } catch (e) {}
          routeLines.splice(idx, 1);
        }
        backbone = null;
      }

      function addMultiRouteSlice(slice) {
        if (slice.length < 2 || token !== routeBuildToken) return;
        var refPoints = slice.map(function(s) { return [s.lat, s.lon]; });
        try {
          var mr = new ymaps.multiRouter.MultiRoute({
            referencePoints: refPoints,
            params: { routingMode: 'auto', results: 1, avoidTrafficJams: false }
          }, {
            boundsAutoApply: false,
            wayPointVisible: false,
            viaPointVisible: false,
            pinVisible: false,
            routeActiveStrokeColor: color,
            routeActiveStrokeWidth: 6,
            routeActiveStrokeStyle: 'solid',
            routeStrokeStyle: 'solid',
            routeStrokeWidth: 4,
            opacity: 0.95
          });
          mr.model.events.add('requestsuccess', function() {
            if (token !== routeBuildToken) return;
            succeeded++;
            if (succeeded > 0) removeBackbone();
          });
          map.geoObjects.add(mr);
          routeLines.push(mr);
        } catch (e) {}
      }

      // Ketma-ket qo'shni juftliklar — aylanma MultiRoute kamayadi.
      var slices = [];
      if (pts.length <= 2) {
        slices.push(pts);
      } else if (pts.length <= STEP + 1) {
        slices.push(pts);
      } else {
        for (var start = 0; start < pts.length - 1; start += Math.max(1, STEP - 1)) {
          var end = Math.min(start + STEP + 1, pts.length);
          slices.push(pts.slice(start, end));
          if (end >= pts.length) break;
        }
      }

      var si = 0;
      function nextSlice() {
        if (token !== routeBuildToken) return;
        if (si >= slices.length) return;
        addMultiRouteSlice(slices[si++]);
        if (si < slices.length) setTimeout(nextSlice, 70);
      }
      nextSlice();
    }

    function addRouteEndpointMarkers(pts) {
      if (!map || !pts.length) return;
      var finish = pts[pts.length - 1];
      if (pts.length > 1) {
        var endPm = new ymaps.Placemark([finish.lat, finish.lon], {
          hintContent: finish.name || 'Yakun',
          iconCaption: 'B',
          balloonContent: '<b>Yakun</b><br/>' + (finish.name || '')
        }, { preset: 'islands#orangeCircleDotIconWithCaption', zIndex: 700 });
        map.geoObjects.add(endPm);
        endpointMarkers.push(endPm);
      }
    }

    function buildMarkersSlice(from, to) {
      return STOPS.slice(from, to).map(function(s) {
        var props = {
          hintContent: s.name,
          balloonContent: '<div style="font-family:system-ui,sans-serif;padding:4px 0"><b>' + s.name + '</b></div>'
        };
        if (s.order) {
          props.iconCaption = String(s.order);
          props.balloonContent = '<div style="font-family:system-ui,sans-serif;padding:4px 0">' +
            '<b>' + s.name + '</b><br/><span style="color:#64748b">№ ' + s.order + ' marshrutda</span></div>';
        }
        var opts = clientMarkerOptions(s);
        if (s.order) {
          opts = Object.assign({}, opts, { iconCaptionMaxWidth: 40 });
        }
        var pm = new ymaps.Placemark([s.lat, s.lon], props, opts);
        pm.events.add('click', function() {
          if (window.StopTap) {
            StopTap.postMessage(JSON.stringify({ clientId: s.id, name: s.name }));
          }
        });
        return pm;
      });
    }

    function addMarkersBatched(start) {
      if (!clusterer) return;
      var end = Math.min(start + MARKER_BATCH, STOPS.length);
      if (end <= start) {
        fitBounds();
        return;
      }
      clusterer.add(buildMarkersSlice(start, end));
      if (end < STOPS.length) {
        var schedule = window.requestAnimationFrame || function(cb) { setTimeout(cb, 16); };
        schedule(function() { addMarkersBatched(end); });
      } else {
        fitBounds();
      }
    }

    function initMap() {
      try {
        map = new ymaps.Map('map', {
          center: [$defaultMapLat, $defaultMapLon],
          zoom: 12,
          controls: ['typeSelector']
        }, { suppressMapOpenBlock: true });

        clusterer = new ymaps.Clusterer({
          preset: 'islands#invertedOrangeClusterIcons',
          groupByCoordinates: false,
          clusterDisableClickZoom: false,
          gridSize: 64
        });
        map.geoObjects.add(clusterer);
        addMarkersBatched(0);
        if (DRAW_LINE) setTimeout(addRouteLine, 40);
        if (window.MapReady) MapReady.postMessage('ok');
      } catch (e) {
        showErr('script_error');
      }
    }

    function bootYmaps() {
      if (typeof ymaps === 'undefined') return false;
      try {
        if (USE_API_KEY && ymaps.meta && ymaps.meta.key && ymaps.meta.key === false) {
          showErr('invalid_key');
          return true;
        }
      } catch (e) { /* eski versiya */ }
      if (NEED_ROUTER) {
        ymaps.ready(['package.full', 'multiRouter.MultiRoute'], initMap);
      } else {
        ymaps.ready(initMap);
      }
      return true;
    }

    window.applyMapData = function(stops, a, b, c) {
      STOPS = stops || [];
      if (arguments.length < 4 || typeof b === 'boolean') {
        // legacy: (stops, route, drawLine)
        DONE_ROUTE = [];
        REMAINING_ROUTE = a || [];
        DRAW_LINE = !!b;
      } else {
        DONE_ROUTE = a || [];
        REMAINING_ROUTE = b || [];
        DRAW_LINE = !!c;
      }
      ICON_CACHE = {};
      if (!map || !clusterer) return;
      clusterer.removeAll();
      clearRouteGraphics();
      var schedule = window.requestAnimationFrame || function(cb) { setTimeout(cb, 0); };
      schedule(function() {
        addMarkersBatched(0);
        if (DRAW_LINE) setTimeout(addRouteLine, 60);
      });
    };

    (function startBoot() {
      var attempts = 0;
      function tick() {
        attempts++;
        if (bootYmaps()) return;
        if (attempts < 400) {
          setTimeout(tick, 50);
          return;
        }
        showErr('script_error');
      }
      tick();
      setTimeout(function() {
        if (!map) showErr('timeout');
      }, 45000);
    })();

    window.zoomIn = function() {
      if (map) map.setZoom(map.getZoom() + 1, { duration: 200 });
    };
    window.zoomOut = function() {
      if (map) map.setZoom(map.getZoom() - 1, { duration: 200 });
    };
    window.panTo = function(lat, lon, zoom) {
      if (map) map.setCenter([lat, lon], zoom || 15, { duration: 300 });
    };
    window.refit = fitBounds;
    window.focusStop = function(lat, lon) {
      if (map) map.setCenter([lat, lon], 16, { duration: 300 });
    };
  </script>
</body>
</html>
''';
}
