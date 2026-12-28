"use client";

import { Button } from "@/components/ui/button";
import { DatePickerPopover, formatRuDateButton, localYmd } from "@/components/ui/date-picker-popover";
import { cn } from "@/lib/utils";
import { CalendarDays } from "lucide-react";
import { useRef, useState } from "react";

export function staffTransferToday(): string {
  return localYmd(new Date());
}

export function StaffTransferDateField({
  value,
  onChange
}: {
  value: string;
  onChange: (iso: string) => void;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        ref={ref}
        type="button"
        variant="outline"
        className={cn("h-10 w-full justify-start gap-2 font-normal", open && "border-primary/60 bg-primary/5")}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((o) => !o)}
      >
        <CalendarDays className="size-4 shrink-0 text-muted-foreground" />
        <span className="truncate tabular-nums">{formatRuDateButton(value) || "дд.мм.гггг"}</span>
      </Button>
      <DatePickerPopover
        open={open}
        onOpenChange={setOpen}
        anchorRef={ref}
        value={value}
        onChange={(iso) => onChange(iso.trim() ? iso : staffTransferToday())}
      />
    </>
  );
}
