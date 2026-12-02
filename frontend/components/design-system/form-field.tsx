"use client";

import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type Props = {
  id: string;
  label: string;
  children: ReactNode;
  error?: string | null;
  hint?: string;
  required?: boolean;
  className?: string;
};

/**
 * Label + control + inline error contract (Stage 1 / Stage 5 a11y).
 * Wires `htmlFor` and `aria-describedby` onto the first control child.
 */
export function FormField({
  id,
  label,
  children,
  error,
  hint,
  required,
  className
}: Props) {
  const showHint = Boolean(hint && !error);
  const hintId = showHint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  const enhanced = Children.map(children, (child, index) => {
    if (index !== 0 || !isValidElement(child)) return child;
    const el = child as ReactElement<{ id?: string; "aria-describedby"?: string; "aria-invalid"?: boolean }>;
    return cloneElement(el, {
      id: el.props.id ?? id,
      "aria-describedby": describedBy ?? el.props["aria-describedby"],
      "aria-invalid": error ? true : el.props["aria-invalid"]
    });
  });

  return (
    <div className={cn("flex flex-col gap-1.5", className)} data-slot="form-field">
      <Label htmlFor={id}>
        {label}
        {required ? (
          <span className="text-destructive" aria-hidden>
            *
          </span>
        ) : null}
      </Label>
      <div>{enhanced}</div>
      {showHint ? (
        <p id={hintId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
