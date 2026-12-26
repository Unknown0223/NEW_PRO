/** Guruhli bog‘lash: mavjud a’zolarga yangilarini qo‘shadi, takrorlarni tashlaydi. */
export function unionPositiveIds(existing: readonly number[], add: readonly number[]): number[] {
  const set = new Set<number>();
  for (const n of existing) {
    if (Number.isInteger(n) && n > 0) set.add(n);
  }
  for (const n of add) {
    if (Number.isInteger(n) && n > 0) set.add(n);
  }
  return [...set];
}
