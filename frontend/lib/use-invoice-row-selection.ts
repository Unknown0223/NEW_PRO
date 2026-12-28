"use client";

import { useCallback, useMemo, useState } from "react";

/** Sahifa qatorlari uchun checkbox tanlov (id bo‘yicha). */
export function useInvoiceRowSelection(rowIds: number[]) {
  const [selected, setSelected] = useState<Set<number>>(() => new Set());

  const idSet = useMemo(() => new Set(rowIds), [rowIds]);

  const selectedIds = useMemo(
    () => [...selected].filter((id) => idSet.has(id)).sort((a, b) => a - b),
    [selected, idSet]
  );

  const allOnPageSelected = rowIds.length > 0 && rowIds.every((id) => selected.has(id));
  const someOnPageSelected = rowIds.some((id) => selected.has(id));

  const toggle = useCallback((id: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const toggleAllOnPage = useCallback(() => {
    setSelected((prev) => {
      const next = new Set(prev);
      const all = rowIds.length > 0 && rowIds.every((id) => next.has(id));
      if (all) {
        for (const id of rowIds) next.delete(id);
      } else {
        for (const id of rowIds) next.add(id);
      }
      return next;
    });
  }, [rowIds]);

  const clear = useCallback(() => setSelected(new Set()), []);

  return {
    selectedIds,
    isSelected: (id: number) => selected.has(id),
    toggle,
    toggleAllOnPage,
    allOnPageSelected,
    someOnPageSelected,
    clear
  };
}
