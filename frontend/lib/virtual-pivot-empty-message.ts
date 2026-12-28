/** VP jadval bo‘sh holati — API xatosini «нет данных» deb yashirmaslik. */
export function virtualPivotEmptyMessage(args: {
  isLoading: boolean;
  isError: boolean;
  rawRowsLength: number;
  isComputing: boolean;
  /** false = sana filtri yo‘q (masalan, остатки). */
  hasDateFilter?: boolean;
}): string {
  if (args.isLoading) return "Загрузка…";
  if (args.isError) {
    return "Не удалось загрузить данные. Обновите страницу или нажмите «Применить».";
  }
  if (args.rawRowsLength === 0) {
    return args.hasDateFilter === false
      ? "Нет данных. Проверьте фильтры и нажмите «Применить»."
      : "Нет данных за выбранный период. Проверьте даты и нажмите «Применить».";
  }
  if (args.isComputing) return "Расчёт сводной…";
  return "Нет строк — откройте «Поля» или «Опции» → Настройки разметки.";
}
