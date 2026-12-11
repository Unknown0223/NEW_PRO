/// Held-order avto-qayta urinish: tarmoq vs doimiy biznes xatosi.
Duration heldOrderRetryDelay({String? apiCode, int? statusCode}) {
  if (_isPermanentHeldOrderFailure(apiCode: apiCode, statusCode: statusCode)) {
    // Agent tuzatishi kerak (foto, narx, ombor…) — 30s spam o‘rniga 5 daqiqa.
    return const Duration(minutes: 5);
  }
  return const Duration(seconds: 30);
}

bool _isPermanentHeldOrderFailure({String? apiCode, int? statusCode}) {
  final code = (apiCode ?? '').trim();
  if (code.isNotEmpty) {
    const permanent = {
      'PhotoReportRequired',
      'NoPrice',
      'BadWarehouse',
      'BadClient',
      'BadProduct',
      'BadQty',
      'VisitRequired',
      'VisitClientMismatch',
      'VisitMockLocation',
      'VisitOutOfRadius',
      'VisitStale',
      'VisitBadTime',
      'CreditLimitExceeded',
      'OrderBlockedByDebt',
      'ConsignmentLimitExceeded',
      'ClientInactive',
      'ShipmentDateRequired',
      'StrategySelectionRequired',
      'StrategySelectionTooMany',
      'StockSnapshotRequired',
      'OrderRestricted',
      'AgentNotOnSlot',
      'ForbiddenRole',
      'ValidationError',
    };
    if (permanent.contains(code)) return true;
  }
  if (statusCode == 400 || statusCode == 403 || statusCode == 422) return true;
  return false;
}
