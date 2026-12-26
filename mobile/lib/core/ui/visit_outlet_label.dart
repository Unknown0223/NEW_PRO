import '../l10n/app_strings_ru.dart';

String visitOutletSecondaryLabel({String? visitDays}) {
  return visitDays?.trim() ?? '';
}

String startVisitSecondaryLabel() => S.noOrderToday;

String visitActionSubtitle({required String code, required String category}) {
  final trimmed = category.trim();
  if (trimmed.isEmpty) return '';
  return 'Категория $trimmed';
}

String visitOutletTitle({required String name, required String code}) {
  final trimmed = name.trim();
  if (trimmed.isNotEmpty) return trimmed;
  return code.trim();
}
