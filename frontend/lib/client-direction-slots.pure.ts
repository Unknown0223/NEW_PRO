/**
 * Mijoz «Направление» kartochkalari: agent yo‘nalishi nomi, dublikat ogohlantirish, tartib.
 */

export type DirectionSlotRef = {
  agentId: string;
  /** Agent spravochnikidan yoki assignment API dan */
  directionKey: string;
  directionLabel: string;
};

export function normalizeDirectionKey(raw: string | null | undefined): string {
  return (raw ?? "").trim().toLocaleLowerCase("ru");
}

export function directionCardTitle(directionLabel: string | null | undefined, index1Based: number): string {
  const label = (directionLabel ?? "").trim();
  if (label) return `Направление: ${label}`;
  return `Направление ${index1Based}`;
}

/** Bir xil yo‘nalishda 2+ agent slot — warning kalitlari (normalize qilingan). */
export function duplicateDirectionKeys(slots: DirectionSlotRef[]): Set<string> {
  const counts = new Map<string, number>();
  for (const s of slots) {
    if (!s.agentId.trim()) continue;
    const k = normalizeDirectionKey(s.directionKey || s.directionLabel);
    if (!k) continue;
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  const dup = new Set<string>();
  for (const [k, n] of counts) {
    if (n >= 2) dup.add(k);
  }
  return dup;
}

export function slotHasDuplicateDirection(slot: DirectionSlotRef, dupKeys: Set<string>): boolean {
  if (!slot.agentId.trim()) return false;
  const k = normalizeDirectionKey(slot.directionKey || slot.directionLabel);
  return k.length > 0 && dupKeys.has(k);
}

export const DUPLICATE_DIRECTION_HINT =
  "На одном клиенте выбраны два или более агента с одним направлением. Оставьте одного агента на направление или смените направление у агента.";

/**
 * Ko‘rsatish tartibi: yo‘nalish nomi bo‘yicha (bo‘sh oxirida), ichida indeks barqaror.
 * `originalIndex` saqlanadi — state indeksi o‘zgarmaydi.
 */
export function sortSlotsByDirectionForDisplay<T extends DirectionSlotRef>(
  slots: T[]
): Array<T & { originalIndex: number }> {
  return slots
    .map((s, originalIndex) => ({ ...s, originalIndex }))
    .sort((a, b) => {
      const ka = normalizeDirectionKey(a.directionLabel || a.directionKey);
      const kb = normalizeDirectionKey(b.directionLabel || b.directionKey);
      const aEmpty = !ka;
      const bEmpty = !kb;
      if (aEmpty !== bEmpty) return aEmpty ? 1 : -1;
      const cmp = ka.localeCompare(kb, "ru");
      if (cmp !== 0) return cmp;
      return a.originalIndex - b.originalIndex;
    });
}
