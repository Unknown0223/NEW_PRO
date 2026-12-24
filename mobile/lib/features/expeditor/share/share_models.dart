import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/expeditor_share_api.dart';
import '../../../core/auth/session.dart';
import '../shared/tezyuk_expeditor_chrome.dart';

class ShareRequestSummary {
  final int id;
  final String status;
  final int senderUserId;
  final int receiverUserId;
  final int orderCount;
  final int acceptedCount;
  final String senderName;
  final String receiverName;
  final DateTime? createdAt;
  final List<ShareOrderLine> orders;

  const ShareRequestSummary({
    required this.id,
    required this.status,
    required this.senderUserId,
    required this.receiverUserId,
    required this.orderCount,
    this.acceptedCount = 0,
    this.senderName = '',
    this.receiverName = '',
    this.createdAt,
    this.orders = const [],
  });

  factory ShareRequestSummary.fromJson(Map<String, dynamic> j) {
    final orders = j['orders'];
    final lines = orders is List
        ? orders
            .whereType<Map>()
            .map((e) => ShareOrderLine.fromJson(Map<String, dynamic>.from(e)))
            .toList()
        : const <ShareOrderLine>[];
    final count = orders is List
        ? orders.length
        : (j['order_count'] as num?)?.toInt() ?? 0;
    return ShareRequestSummary(
      id: (j['id'] as num).toInt(),
      status: (j['status'] ?? '').toString(),
      senderUserId: (j['sender_user_id'] as num?)?.toInt() ?? 0,
      receiverUserId: (j['receiver_user_id'] as num?)?.toInt() ?? 0,
      orderCount: count,
      acceptedCount: lines.where((o) => o.accepted).length,
      senderName: (j['sender_name'] ?? '').toString().trim(),
      receiverName: (j['receiver_name'] ?? '').toString().trim(),
      createdAt: DateTime.tryParse((j['created_at'] ?? '').toString())?.toLocal(),
      orders: lines,
    );
  }

  /// Ro‘yxat yorlig‘i — faqat nom (id qo‘shilmaydi).
  String counterpartLabel({required bool inbox}) {
    final name = inbox ? senderName : receiverName;
    return name.isEmpty ? '—' : name;
  }
}

class ShareOrderLine {
  final int orderId;
  final bool accepted;
  final bool locked;

  const ShareOrderLine({
    required this.orderId,
    required this.accepted,
    required this.locked,
  });

  factory ShareOrderLine.fromJson(Map<String, dynamic> j) => ShareOrderLine(
        orderId: (j['order_id'] as num?)?.toInt() ?? 0,
        accepted: j['accepted'] == true,
        locked: j['locked'] == true,
      );
}

class ShareHandoffMark {
  final String party;
  final double? lat;
  final double? lng;
  final String photoKey;

  const ShareHandoffMark({
    required this.party,
    this.lat,
    this.lng,
    this.photoKey = '',
  });

  bool get hasPhoto => photoKey.isNotEmpty;

  factory ShareHandoffMark.fromJson(Map<String, dynamic> j) => ShareHandoffMark(
        party: (j['party'] ?? '').toString(),
        lat: (j['lat'] as num?)?.toDouble(),
        lng: (j['lng'] as num?)?.toDouble(),
        photoKey: (j['photo_key'] ?? '').toString(),
      );
}

class ShareDetail {
  final ShareRequestSummary summary;
  final List<ShareHandoffMark> handoffs;
  final bool isReceiver;

  const ShareDetail({
    required this.summary,
    required this.handoffs,
    required this.isReceiver,
  });

  int get id => summary.id;
  String get status => summary.status;
  List<ShareOrderLine> get orders => summary.orders;
  String get counterpartName =>
      isReceiver ? summary.senderName : summary.receiverName;
  bool get anyLocked => orders.any((o) => o.locked);

  ShareHandoffMark? handoffOf(String party) {
    for (final h in handoffs) {
      if (h.party == party) return h;
    }
    return null;
  }
}

/// Tafsilot + ro‘yxatdagi ism (detail javobida ism yo‘q).
Future<ShareDetail> loadShareDetail(WidgetRef ref, int requestId) async {
  final session = ref.read(sessionProvider);
  final slug = session.tenantSlug ?? '';
  final api = ref.read(expeditorShareApiProvider);
  final row = await api.get(slug, requestId);
  final myId = session.user?.id;
  final isReceiver =
      myId != null && (row['receiver_user_id'] as num?)?.toInt() == myId;
  var names = <String, dynamic>{};
  try {
    final box = await api.list(slug, box: isReceiver ? 'inbox' : 'outbox');
    names = box.firstWhere(
      (r) => (r['id'] as num?)?.toInt() == requestId,
      orElse: () => <String, dynamic>{},
    );
  } catch (_) {}
  final handoffs = row['handoffs'];
  return ShareDetail(
    summary: ShareRequestSummary.fromJson({
      ...row,
      'sender_name': names['sender_name'],
      'receiver_name': names['receiver_name'],
    }),
    handoffs: handoffs is List
        ? handoffs
            .whereType<Map>()
            .map((e) => ShareHandoffMark.fromJson(Map<String, dynamic>.from(e)))
            .toList()
        : const [],
    isReceiver: isReceiver,
  );
}

String shareRequestCode(int id) => 'UL-$id';

Map<int, Map<String, dynamic>> shareVisitIndex(
  List<Map<String, dynamic>> rows,
) =>
    {
      for (final r in rows)
        if (r['order_id'] is num) (r['order_id'] as num).toInt(): r,
    };

String shareOrderNumber(Map<String, dynamic>? visit, int orderId) {
  final n = visit?['order_number']?.toString().trim() ?? '';
  return '#${n.isEmpty ? orderId : n}';
}

String shareStatusLabel(String status) {
  switch (status) {
    case 'kutilmoqda':
      return expeditorLabel('Ожидает', 'Kutilmoqda');
    case 'korildi':
      return expeditorLabel('Просмотрено', 'Ko\'rildi');
    case 'qisman_qabul':
      return expeditorLabel('Частично принято', 'Qisman qabul qilindi');
    case 'qabul_qilindi':
      return expeditorLabel('Принято', 'Qabul qilindi');
    case 'yuk_kutilmoqda':
      return expeditorLabel('Нужен груз/фото', 'Yuk/foto kerak');
    case 'faol':
      return expeditorLabel('Активно', 'Faol');
    case 'rad':
      return expeditorLabel('Отклонено', 'Rad etildi');
    case 'bekor':
      return expeditorLabel('Отменено', 'Bekor qilindi');
    case 'qaytarish_kutilmoqda':
      return expeditorLabel('Ожидает возврат', 'Qaytarish kutilmoqda');
    case 'qaytarildi':
      return expeditorLabel('Возвращено', 'Qaytarildi');
    case 'tugallandi':
      return expeditorLabel('Завершено', 'Tugallandi');
    default:
      return status;
  }
}
