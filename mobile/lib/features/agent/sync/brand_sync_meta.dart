import '../../auth/entrance/role_welcome_meta.dart';
import 'manual_sync_provider.dart';

/// Shablon BrandSync.tsx — `quick` / `full` (identity keyinroq).
enum BrandSyncVariant { quick, full }

class BrandSyncStepMeta {
  final String label;
  final String kb;
  const BrandSyncStepMeta(this.label, this.kb);
}

class BrandSyncMeta {
  final String title;
  final String hint;
  final List<BrandSyncStepMeta> steps;
  const BrandSyncMeta({
    required this.title,
    required this.hint,
    required this.steps,
  });
}

BrandSyncMeta brandSyncMeta(BrandSyncVariant variant) {
  switch (variant) {
    case BrandSyncVariant.quick:
      return const BrandSyncMeta(
        title: 'Обычная синхронизация',
        hint: 'Отправляются только изменённые записи',
        steps: [
          BrandSyncStepMeta('Farqni topish', '3 yozuv'),
          BrandSyncStepMeta('Buyurtmalar', '2 ta'),
          BrandSyncStepMeta('Foto hisobotlar', '1.4 MB'),
          BrandSyncStepMeta('Tasdiq qabul qilish', 'ok'),
        ],
      );
    case BrandSyncVariant.full:
      return const BrandSyncMeta(
        title: 'Полная синхронизация',
        hint: 'Кэш обновляется полностью',
        steps: [
          BrandSyncStepMeta('Savdo nuqtalari', '342'),
          BrandSyncStepMeta('Katalog va narxlar', '1 208'),
          BrandSyncStepMeta('Ombor qoldiqlari', '3 ombor'),
          BrandSyncStepMeta('Bonus va skidka', '6 qoida'),
          BrandSyncStepMeta('Buyurtmalar', '24 ta'),
          BrandSyncStepMeta('Foto hisobotlar', '8 ta'),
          BrandSyncStepMeta('Marshrut va tabel', '12 vizit'),
        ],
      );
  }
}

BrandSyncVariant brandSyncVariantFromFull(bool full) =>
    full ? BrandSyncVariant.full : BrandSyncVariant.quick;

/// Gibrid: real progress → vizual bosqich (0..n).
/// Success bo‘lguncha oxirgi bosqich «now» qoladi — CTA faqat success da.
int brandSyncVisualStep({
  required double progress,
  required bool success,
  required int stepCount,
}) {
  if (stepCount <= 0) return 0;
  if (success) return stepCount;
  final p = progress.clamp(0.0, 0.999);
  return (p * stepCount).floor().clamp(0, stepCount - 1);
}

String brandSyncRoleWord(String? role) => roleWelcomeMeta(role).word;

String brandSyncDoneTitle() => 'Синхронизация завершена';

String brandSyncContinueLabel({required bool done}) =>
    done ? 'Продолжить' : 'Синхронизация…';

String brandSyncSuccessLabel() => 'Синхронизация выполнена';

String brandSyncReadyLabel() => 'ГОТОВО';

/// Sinxron ekrani shablon raqamlarini emas, yuklangan sonlarni ko‘rsatadi.
List<BrandSyncStepMeta> brandSyncVisibleSteps(ManualSyncState state) {
  final variant = brandSyncVariantFromFull(state.full);
  final meta = brandSyncMeta(variant);
  if (state.status != ManualSyncStatus.success) {
    return [
      for (final step in meta.steps)
        BrandSyncStepMeta(_ruSyncLabel(step.label), '···'),
    ];
  }
  final result = state.result;
  final clients = result?.clients ?? state.clientsLoaded;
  final products = result?.products ?? 0;
  final orders = result?.orders ?? 0;
  if (variant == BrandSyncVariant.quick) {
    return [
      BrandSyncStepMeta('Изменения', '${state.recordCount}'),
      BrandSyncStepMeta('Заказы', '${state.ordersSent}'),
      BrandSyncStepMeta('Фотоотчёты', '${state.photosSent}'),
      const BrandSyncStepMeta('Подтверждение', 'ок'),
    ];
  }
  return [
    BrandSyncStepMeta('Торговые точки', '$clients'),
    BrandSyncStepMeta('Каталог и цены', '$products'),
    BrandSyncStepMeta('Цены', '${result?.prices ?? 0}'),
    BrandSyncStepMeta('Заказы', '$orders'),
    BrandSyncStepMeta('Фотоотчёты', '${state.photosSent}'),
    BrandSyncStepMeta('Записей', '${state.recordCount}'),
    const BrandSyncStepMeta('Готово', 'ок'),
  ];
}

String _ruSyncLabel(String label) {
  switch (label) {
    case 'Savdo nuqtalari':
      return 'Торговые точки';
    case 'Katalog va narxlar':
      return 'Каталог и цены';
    case 'Ombor qoldiqlari':
      return 'Остатки склада';
    case 'Bonus va skidka':
      return 'Бонус и скидка';
    case 'Buyurtmalar':
      return 'Заказы';
    case 'Foto hisobotlar':
      return 'Фотоотчёты';
    case 'Marshrut va tabel':
      return 'Маршрут и табель';
    case 'Farqni topish':
      return 'Изменения';
    case 'Tasdiq qabul qilish':
      return 'Подтверждение';
    default:
      return label;
  }
}
