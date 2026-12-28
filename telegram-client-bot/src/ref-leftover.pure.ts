import type { RefOption } from "./types.js";

/** Katalogda nom yoki kod allaqachon bo‘lsa, leftover qator qo‘shilmaydi. Nom yo‘qida kod fallback. */
export function mergeLeftoverRefOpts(existing: RefOption[], leftovers: string[]): RefOption[] {
  const map = new Map(existing.map((o) => [o.value, o]));
  for (const raw of leftovers) {
    const t = raw.trim();
    if (!t) continue;
    let covered = map.has(t);
    if (!covered) {
      for (const o of map.values()) {
        if (o.label === t) {
          covered = true;
          break;
        }
      }
    }
    if (!covered) map.set(t, { value: t, label: t });
  }
  return [...map.values()];
}
