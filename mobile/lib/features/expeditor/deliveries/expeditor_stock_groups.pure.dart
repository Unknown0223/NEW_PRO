/// Mashina qoldig'i — kategoriya guruhlari va hajm (API maydonlari bo'lsa).
library;

num _n(dynamic v) => (v as num?) ?? 0;

class StockCategoryGroup {
  final String category;
  final List<Map<String, dynamic>> products;
  final num remainingQty;
  final double volumeM3;
  final double weightKg;

  const StockCategoryGroup({
    required this.category,
    required this.products,
    required this.remainingQty,
    required this.volumeM3,
    required this.weightKg,
  });
}

class StockVolumeTotals {
  final double remainingVolumeM3;
  final double loadedVolumeM3;
  final double remainingWeightKg;
  final double loadedWeightKg;
  final bool hasVolume;

  const StockVolumeTotals({
    required this.remainingVolumeM3,
    required this.loadedVolumeM3,
    required this.remainingWeightKg,
    required this.loadedWeightKg,
    required this.hasVolume,
  });
}

List<StockCategoryGroup> groupStockByCategory(
  List<Map<String, dynamic>> products, {
  String uncategorized = 'Kategoriyasiz',
}) {
  final map = <String, List<Map<String, dynamic>>>{};
  for (final p in products) {
    final raw = (p['category']?.toString() ?? '').trim();
    final key = raw.isEmpty ? uncategorized : raw;
    map.putIfAbsent(key, () => []).add(p);
  }
  final keys = map.keys.toList()..sort();
  return [
    for (final k in keys)
      StockCategoryGroup(
        category: k,
        products: map[k]!,
        remainingQty: map[k]!.fold<num>(0, (s, p) => s + _n(p['remaining_qty'])),
        volumeM3: map[k]!.fold<double>(
          0,
          (s, p) => s + _n(p['volume_m3']).toDouble() * _n(p['remaining_qty']),
        ),
        weightKg: map[k]!.fold<double>(
          0,
          (s, p) => s + _n(p['weight_kg']).toDouble() * _n(p['remaining_qty']),
        ),
      ),
  ];
}

StockVolumeTotals stockVolumeTotals(List<Map<String, dynamic>> products) {
  var remV = 0.0;
  var loadV = 0.0;
  var remW = 0.0;
  var loadW = 0.0;
  var has = false;
  for (final p in products) {
    final vol = p['volume_m3'];
    final wt = p['weight_kg'];
    if (vol != null || wt != null) has = true;
    final v = _n(vol).toDouble();
    final w = _n(wt).toDouble();
    remV += v * _n(p['remaining_qty']);
    loadV += v * _n(p['loaded_qty']);
    remW += w * _n(p['remaining_qty']);
    loadW += w * _n(p['loaded_qty']);
  }
  return StockVolumeTotals(
    remainingVolumeM3: remV,
    loadedVolumeM3: loadV,
    remainingWeightKg: remW,
    loadedWeightKg: loadW,
    hasVolume: has && (remV > 0 || loadV > 0 || remW > 0 || loadW > 0),
  );
}
