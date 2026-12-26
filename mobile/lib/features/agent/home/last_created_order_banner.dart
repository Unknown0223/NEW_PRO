import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/l10n/app_strings_ru.dart';

/// Asosiy sahifada yangi yaratilgan / navbatdagi zakaz raqamini ko‘rsatish.
class LastCreatedOrderBanner {
  final String number;
  final int? orderId;
  final String? clientName;
  /// Serverga hali yuborilmagan (post-order delay hold).
  final bool queued;

  const LastCreatedOrderBanner({
    required this.number,
    this.orderId,
    this.clientName,
    this.queued = false,
  });

  String get title =>
      queued ? S.orderQueuedBanner : S.orderCreatedBanner(number);

  String get subtitle {
    final name = clientName?.trim();
    if (name != null && name.isNotEmpty) return name;
    return queued ? S.orderQueuedBannerHint : S.orderCreatedBannerHint;
  }
}

final lastCreatedOrderBannerProvider =
    StateProvider<LastCreatedOrderBanner?>((ref) => null);
