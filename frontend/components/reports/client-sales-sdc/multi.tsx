"use client";

import { SearchableMultiSelectPanel } from "@/components/ui/searchable-multi-select-panel";
import type { Opt } from "./types";

export function Multi({ placeholder, searchPlaceholder, items, values, onChange }: { placeholder: string; searchPlaceholder: string; items: Opt[]; values: string[]; onChange: (next: string[]) => void }) {
  return (
    <SearchableMultiSelectPanel
      label={placeholder}
      hideOuterLabel
      hidePopoverHeader
      floatLabelWhenSelected
      triggerPlaceholder={placeholder}
      items={items}
      selected={new Set(values)}
      onSelectedChange={(next) => {
        const resolved = typeof next === "function" ? next(new Set(values)) : next;
        onChange(Array.from(resolved).map(String));
      }}
      searchable
      searchPlaceholder={searchPlaceholder}
      minPopoverWidth={260}
      maxListHeightClass="max-h-44"
    />
  );
}
