"use client";

import {
  useCallback,
  useDeferredValue,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState
} from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { matchesSearchTokens } from "@/lib/search-text";
import { computeMultiSelectPopoverWidth } from "@/lib/multi-select-popover-width";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const checkboxCls =
  "mt-0.5 h-4 w-4 shrink-0 rounded border border-input accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";

export type SearchableMultiSelectItem<T extends string | number = number> = {
  id: T;
  title: string;
  subtitle?: string | null;
  /** Qidiruv uchun qo‘shimcha matn (kod, login) — `title`da chiqarilmaydi */
  searchText?: string | null;
};

type Props<T extends string | number> = {
  label: string;
  items: SearchableMultiSelectItem<T>[];
  selected: Set<T>;
  onSelectedChange: React.Dispatch<React.SetStateAction<Set<T>>>;
  /** false — qidiruv yo‘q (qisqa ro‘yxatlar, masalan hafta kunlari) */
  searchable?: boolean;
  searchPlaceholder?: string;
  search?: string;
  onSearchChange?: (value: string) => void;
  loading?: boolean;
  emptyMessage?: string;
  maxListHeightClass?: string;
  className?: string;
  selectAllLabel?: string;
  clearVisibleLabel?: string;
  /** Yopiq holatdagi tugma matni (tanlanmagan bo‘lsa) */
  triggerPlaceholder?: string;
  /** Minimal dropdown kengligi (px) */
  minPopoverWidth?: number;
  /** true — tashqi `label` matni (tugma ustidagi) ko‘rinmaydi (ixcham filtr panellari) */
  hideOuterLabel?: boolean;
  /** Tugma (trigger) uchun qo‘shimcha klasslar — boshqa filtrlar bilan bir xil ko‘rinish */
  triggerClassName?: string;
  /** O‘sganda barcha ochiq portal-dropdownlar yopiladi */
  closeToken?: number;
  onOpenChange?: (open: boolean) => void;
  /** Tanlanganlar uchun trigger matni (masalan, nomlar vergul bilan) */
  formatTriggerSummary?: (selected: Set<T>, items: SearchableMultiSelectItem<T>[]) => string;
  /** Dropdown ichidagi yuqori sarlavha panelini yashirish */
  hidePopoverHeader?: boolean;
  /** true — `search` bo‘yicha `items` ro‘yxati panel ichida kesiladi (parent alohida filtrlashi shart emas) */
  filterItemsBySearch?: boolean;
  /** Bo‘sh tanlov (= «hammasi») uchun tezkor tiklash */
  resetAllLabel?: string | null;
  /** true — trigger va ochilish o‘chiriladi (masalan, majburiy «только вы» rejimi) */
  disabled?: boolean;
  /** Controlled ochilish (accordion) — berilsa ichki `open` state o‘rniga ishlatiladi */
  open?: boolean;
  /**
   * true — portal o‘rniga trigger ostida ochiladi (Dialog ichida qidiruv uchun).
   * Yopiq holatda oddiy select; bosilganda pastga expand.
   */
  inline?: boolean;
  /**
   * `hideOuterLabel` bilan: true (default) — float faqat tanlovdan keyin
   * (bo‘shda faqat `triggerPlaceholder || label`, ikki marta nom chiqmaydi);
   * false — label doim absolute float (FlatReport / «Все …» uslubi).
   */
  floatLabelWhenSelected?: boolean;
};

/** Trigger ustidagi absolute label — test va ikkala trigger rejimi uchun. */
export function multiSelectShowFloatLabel(
  hideOuterLabel: boolean,
  label: string,
  floatLabelWhenSelected: boolean,
  selectedCount: number
): boolean {
  if (!hideOuterLabel || !label) return false;
  if (floatLabelWhenSelected) return selectedCount > 0;
  return true;
}

function HeaderSelectAllCheckbox({
  allSelected,
  someSelected,
  disabled,
  onChange
}: {
  allSelected: boolean;
  someSelected: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el) el.indeterminate = someSelected;
  }, [someSelected]);
  return (
    <input
      ref={ref}
      type="checkbox"
      className={checkboxCls}
      checked={allSelected}
      disabled={disabled}
      onChange={(e) => onChange(e.target.checked)}
    />
  );
}

function rowKey<T extends string | number>(id: T) {
  return `${typeof id}:${String(id)}`;
}

/**
 * Bosilganda ochiladigan ko‘p tanlov: qidiruv + checkboxlar + «выбрать все».
 * Dialog ichida kesilmasligi uchun ro‘yxat `document.body` ga portal qilinadi.
 */
export function SearchableMultiSelectPanel<T extends string | number = number>({
  label,
  items,
  selected,
  onSelectedChange,
  searchable = true,
  searchPlaceholder = "Поиск",
  search = "",
  onSearchChange = () => {},
  loading = false,
  emptyMessage = "Нет строк",
  maxListHeightClass = "max-h-52",
  className,
  selectAllLabel = "Выбрать все на экране",
  clearVisibleLabel = "Снять на экране",
  triggerPlaceholder = "Нажмите, чтобы выбрать",
  minPopoverWidth = 300,
  hideOuterLabel = false,
  triggerClassName,
  closeToken,
  onOpenChange,
  formatTriggerSummary,
  hidePopoverHeader = false,
  filterItemsBySearch = true,
  resetAllLabel = null,
  disabled = false,
  inline = false,
  open: openProp,
  floatLabelWhenSelected = true
}: Props<T>) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const open = openProp ?? uncontrolledOpen;
  const [mounted, setMounted] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const [coords, setCoords] = useState({ top: 0, left: 0, width: minPopoverWidth });
  const closeTokRef = useRef<number | undefined>(undefined);

  const setOpenTracked = useCallback(
    (next: boolean | ((prev: boolean) => boolean)) => {
      const prev = openProp ?? uncontrolledOpen;
      const resolved = typeof next === "function" ? (next as (p: boolean) => boolean)(prev) : next;
      if (openProp === undefined) {
        setUncontrolledOpen(resolved);
      }
      if (resolved !== prev) onOpenChange?.(resolved);
    },
    [onOpenChange, openProp, uncontrolledOpen]
  );

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (disabled) setOpenTracked(false);
  }, [disabled, setOpenTracked]);

  useEffect(() => {
    if (closeToken === undefined) return;
    if (closeTokRef.current === undefined) {
      closeTokRef.current = closeToken;
      return;
    }
    if (closeToken === closeTokRef.current) return;
    closeTokRef.current = closeToken;
    setOpenTracked(false);
  }, [closeToken, setOpenTracked]);

  const [localSearch, setLocalSearch] = useState(search);
  useEffect(() => {
    setLocalSearch(search);
  }, [search]);
  const deferredSearch = useDeferredValue(localSearch);
  const displayItems = useMemo(() => {
    if (!filterItemsBySearch) return items;
    const q = deferredSearch.trim().toLowerCase();
    if (!q) return items;
    return items.filter((i) => {
      const hay = `${String(i.title)} ${String(i.subtitle ?? "")} ${String(i.searchText ?? "")} ${String(i.id)}`;
      return matchesSearchTokens(hay, deferredSearch);
    });
  }, [items, deferredSearch, filterItemsBySearch]);

  const visibleIds = displayItems.map((i) => i.id);
  const hasVisible = visibleIds.length > 0;
  const allVisibleSelected = hasVisible && visibleIds.every((id) => selected.has(id));
  const someVisibleSelected =
    hasVisible && visibleIds.some((id) => selected.has(id)) && !allVisibleSelected;

  const updatePosition = useCallback(() => {
    const t = triggerRef.current;
    if (!t) return;
    const r = t.getBoundingClientRect();
    const vw = typeof window !== "undefined" ? window.innerWidth : 1200;
    const vh = typeof window !== "undefined" ? window.innerHeight : 800;
    const w = computeMultiSelectPopoverWidth(r.width, minPopoverWidth, vw);
    let left = r.left;
    if (left + w > vw - 8) left = Math.max(8, vw - w - 8);

    const gap = 6;
    const popHeight = popRef.current?.offsetHeight ?? 360;
    let top = r.bottom + gap;
    if (top + popHeight > vh - 8) {
      const above = r.top - gap - popHeight;
      top = above >= 8 ? above : Math.max(8, vh - popHeight - 8);
    }

    setCoords((prev) =>
      prev.top === top && prev.left === left && prev.width === w ? prev : { top, left, width: w }
    );
  }, [minPopoverWidth]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    const raf = requestAnimationFrame(() => updatePosition());
    // Faqat trigger — popRef RO + nested scroll capture «kengayib-surilib» beradi.
    const ro =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => updatePosition()) : null;
    if (ro && triggerRef.current) ro.observe(triggerRef.current);
    // Capture emas — filtr qatori overflow-x scroll titratmasin.
    window.addEventListener("scroll", updatePosition);
    window.addEventListener("resize", updatePosition);
    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener("scroll", updatePosition);
      window.removeEventListener("resize", updatePosition);
    };
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenTracked(false);
    };
    document.addEventListener("keydown", onKey);

    // Inline (accordion) rejimda mousedown-outside yo‘q:
    // aks holda boshqa triggerga bosganda panel mousedown da yopilib, click yo‘qoladi.
    if (inline) {
      return () => document.removeEventListener("keydown", onKey);
    }

    // Ochuvchi click tugagach ulang — bir xil gesture da darhol yopilmasin.
    let onDoc: ((e: MouseEvent) => void) | null = null;
    const timer = window.setTimeout(() => {
      onDoc = (e: MouseEvent) => {
        const node = e.target as Node;
        if (triggerRef.current?.contains(node)) return;
        if (popRef.current?.contains(node)) return;
        setOpenTracked(false);
      };
      document.addEventListener("mousedown", onDoc);
    }, 0);
    return () => {
      window.clearTimeout(timer);
      if (onDoc) document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, setOpenTracked, inline]);

  const toggleVisibleAll = (checked: boolean) => {
    onSelectedChange((prev) => {
      const n = new Set(prev);
      if (checked) {
        for (const id of visibleIds) n.add(id);
      } else {
        for (const id of visibleIds) n.delete(id);
      }
      return n;
    });
  };

  const clearVisible = () => {
    onSelectedChange((prev) => {
      const n = new Set(prev);
      for (const id of visibleIds) n.delete(id);
      return n;
    });
  };

  const toggleOne = (id: T, checked: boolean) => {
    onSelectedChange((prev) => {
      const n = new Set(prev);
      if (checked) n.add(id);
      else n.delete(id);
      return n;
    });
  };

  const triggerSummary =
    formatTriggerSummary != null
      ? formatTriggerSummary(selected, items)
        : selected.size === 0
          ? ""
          : (() => {
              const first = items.find((x) => selected.has(x.id));
              const title = first?.title ?? triggerPlaceholder;
              return selected.size > 1 ? `${title} (+${selected.size - 1})` : title;
            })();

  const searchActive = searchable && search.trim().length > 0;
  const showFloatLabel = multiSelectShowFloatLabel(
    hideOuterLabel,
    label,
    floatLabelWhenSelected,
    selected.size
  );

  const panelBody = (
    <>
      {hidePopoverHeader || inline ? null : (
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border/80 bg-muted/40 px-3 py-2">
          <span className="text-xs font-semibold tracking-tight">{label}</span>
          <span className="rounded-full bg-primary/12 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-primary">
            {selected.size} выбр.
          </span>
        </div>
      )}

      {searchable ? (
        <div className="relative shrink-0 border-b border-border/60 px-3 py-2">
          <Search
            className="pointer-events-none absolute left-5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            className="h-9 border-input bg-background pl-9 text-sm shadow-none"
            placeholder={searchPlaceholder}
            value={localSearch}
            disabled={disabled}
            onChange={(e) => {
              setLocalSearch(e.target.value);
              onSearchChange(e.target.value);
            }}
            onMouseDown={(e) => e.stopPropagation()}
            aria-label={searchPlaceholder}
          />
        </div>
      ) : null}

      {resetAllLabel ? (
        <div className="shrink-0 border-b border-border/60 px-3 py-1.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 w-full justify-center text-[11px] text-muted-foreground hover:text-foreground"
            disabled={disabled}
            onClick={() => {
              onSelectedChange(new Set());
              onSearchChange("");
            }}
          >
            {resetAllLabel}
          </Button>
        </div>
      ) : null}

      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border/60 bg-muted/15 px-3 py-2">
        <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
          <HeaderSelectAllCheckbox
            allSelected={allVisibleSelected}
            someSelected={someVisibleSelected}
            disabled={disabled || !hasVisible || loading}
            onChange={(checked) => toggleVisibleAll(checked)}
          />
          <span>{selectAllLabel}</span>
        </label>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-7 px-2 text-[11px] text-muted-foreground hover:text-foreground"
          disabled={disabled || !hasVisible || loading}
          onClick={clearVisible}
        >
          {clearVisibleLabel}
        </Button>
      </div>

      <div className={cn("min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain", maxListHeightClass)}>
        {loading ? (
          <p className="px-3 py-6 text-center text-xs text-muted-foreground">Загрузка…</p>
        ) : displayItems.length === 0 ? (
          <p className="px-3 py-6 text-center text-xs text-muted-foreground">{emptyMessage}</p>
        ) : (
          <ul className="divide-y divide-border/60">
            {displayItems.map((item) => {
              const isOn = selected.has(item.id);
              return (
                <li key={rowKey(item.id)} role="option" aria-selected={isOn}>
                  <label
                    className={cn(
                      "flex cursor-pointer items-start gap-2.5 px-3 py-2 text-sm transition-colors hover:bg-muted/50",
                      isOn && "bg-primary/[0.06]",
                      disabled && "cursor-not-allowed opacity-60"
                    )}
                  >
                    <input
                      type="checkbox"
                      className={checkboxCls}
                      checked={isOn}
                      disabled={disabled}
                      onChange={(e) => toggleOne(item.id, e.target.checked)}
                    />
                    <span className="min-w-0 flex-1">
                      {item.subtitle ? (
                        <span
                          className="block truncate font-mono text-[10px] font-medium leading-tight text-muted-foreground"
                          title={item.subtitle}
                        >
                          {item.subtitle}
                        </span>
                      ) : null}
                      <span className="block whitespace-normal break-words text-[13px] leading-snug" title={item.title}>
                        {item.title}
                      </span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="shrink-0 border-t border-border/60 bg-muted/20 px-3 py-1.5 text-[10px] text-muted-foreground">
        На экране: <span className="font-medium tabular-nums text-foreground/80">{displayItems.length}</span>
        {searchActive ? " (по поиску)" : ""}
        {inline && selected.size > 0 ? (
          <>
            {" · "}
            Выбрано:{" "}
            <span className="font-medium tabular-nums text-foreground/80">{selected.size}</span>
          </>
        ) : null}
      </div>
    </>
  );

  if (inline) {
    return (
      <div className={cn("w-full", className)}>
        {hideOuterLabel ? null : (
          <span className="mb-1 block text-xs font-medium text-muted-foreground">{label}</span>
        )}
        <button
          ref={triggerRef}
          type="button"
          disabled={disabled}
          className={cn(
            "relative flex min-h-8 w-full min-w-0 items-center justify-between gap-2 rounded-lg border border-input bg-background px-2 py-1.5 text-left text-xs shadow-sm outline-none transition-colors",
            "hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
            open && "ring-2 ring-ring ring-offset-2",
            disabled && "opacity-60",
            triggerClassName
          )}
          aria-expanded={open}
          aria-controls={listId}
          aria-haspopup="listbox"
          onClick={() => {
            if (!disabled) setOpenTracked((v) => !v);
          }}
        >
          {showFloatLabel ? (
            <span className="pointer-events-none absolute left-2 top-0 -translate-y-1/2 bg-inherit px-1 text-[11px] font-medium leading-none text-muted-foreground">
              {label}
            </span>
          ) : null}
          <span
            className={cn(
              "min-w-0 flex-1 truncate",
              selected.size === 0 ? "text-muted-foreground" : null,
              showFloatLabel ? "pt-1" : null
            )}
          >
            {selected.size === 0 ? triggerPlaceholder || label : triggerSummary}
          </span>
          <ChevronDown
            className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")}
            aria-hidden
          />
        </button>
        {open && !disabled ? (
          <div
            ref={popRef}
            id={listId}
            role="listbox"
            aria-multiselectable
            className={cn(
              "mt-1.5 flex max-h-[min(50vh,360px)] flex-col overflow-hidden rounded-lg border border-input bg-background shadow-sm"
            )}
          >
            {panelBody}
          </div>
        ) : null}
      </div>
    );
  }

  const popoverContent = (
    <div
      ref={popRef}
      id={listId}
      role="listbox"
      aria-multiselectable
      className={cn(
        "fixed z-[500] flex max-h-[min(55vh,420px)] flex-col overflow-hidden rounded-lg border border-border bg-card text-card-foreground shadow-lg ring-1 ring-black/5 dark:ring-white/10"
      )}
      style={{
        top: coords.top,
        left: coords.left,
        width: coords.width
      }}
    >
      {panelBody}
    </div>
  );

  return (
    <div className={cn("w-full", className)}>
      {hideOuterLabel ? null : (
        <span className="mb-1 block text-xs font-medium text-muted-foreground">{label}</span>
      )}
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        className={cn(
          "relative flex min-h-8 w-full min-w-0 items-center justify-between gap-2 rounded-lg border border-input bg-background px-2 py-1.5 text-left text-xs shadow-sm outline-none transition-colors",
          "hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
          open && "ring-2 ring-ring ring-offset-2",
          disabled && "opacity-60",
          triggerClassName
        )}
        aria-expanded={open}
        aria-controls={listId}
        aria-haspopup="listbox"
        onClick={() => {
          if (!disabled) setOpenTracked((v) => !v);
        }}
      >
        {showFloatLabel ? (
          <span className="pointer-events-none absolute left-2 top-0 z-[1] -translate-y-1/2 bg-inherit px-1 text-[11px] font-medium leading-none text-muted-foreground">
            {label}
          </span>
        ) : null}
        <span
          className={cn(
            "min-w-0 flex-1 truncate",
            selected.size === 0 ? "text-muted-foreground" : null,
            showFloatLabel ? "pt-1" : null
          )}
        >
          {selected.size === 0 ? triggerPlaceholder || label : triggerSummary}
        </span>
        <ChevronDown
          className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")}
          aria-hidden
        />
      </button>
      {mounted && open && !disabled ? createPortal(popoverContent, document.body) : null}
    </div>
  );
}
