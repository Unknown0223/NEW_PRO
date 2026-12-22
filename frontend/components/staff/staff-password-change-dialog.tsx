"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { AxiosError } from "axios";
import { useMutation } from "@tanstack/react-query";
import { Eye, EyeOff, KeyRound, Loader2 } from "lucide-react";
import { api } from "@/lib/api";
import { firstMessagePerField, firstValidationUserHint, getZodFlattenFromApiErrorBody } from "@/lib/api-validation-details";
import { getUserFacingError, withApiSupportLine } from "@/lib/error-utils";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";

export type StaffPasswordApiSegment =
  | "agents"
  | "supervisors"
  | "expeditors"
  | "collectors"
  | "auditors"
  | "skladchik"
  | "operators";

type Props = {
  open: boolean;
  tenantSlug: string;
  apiSegment: StaffPasswordApiSegment;
  userId: number | null;
  login: string;
  onClose: () => void;
  onDone: () => void;
};

/** Jadval qatoridagi kalit — kichik parol o‘zgartirish oynasi. */
export function StaffPasswordChangeDialog({
  open,
  tenantSlug,
  apiSegment,
  userId,
  login,
  onClose,
  onDone
}: Props) {
  const fieldId = useId();
  const errorId = `${fieldId}-error`;
  const hintId = `${fieldId}-hint`;
  const inputRef = useRef<HTMLInputElement>(null);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [passErr, setPassErr] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setPassword("");
    setShowPassword(false);
    setPassErr(null);
    const t = window.setTimeout(() => {
      if (window.matchMedia("(pointer: fine)").matches) {
        inputRef.current?.focus();
      }
    }, 0);
    return () => window.clearTimeout(t);
  }, [open, userId]);

  const mut = useMutation({
    mutationFn: async () => {
      if (userId == null || userId <= 0) return;
      await api.patch(`/api/${tenantSlug}/${apiSegment}/${userId}`, { password });
    },
    onMutate: () => setPassErr(null),
    onSuccess: () => void onDone(),
    onError: (e: unknown) => {
      const ax = e as AxiosError<{ error?: string; message?: string }>;
      const flat = getZodFlattenFromApiErrorBody(ax.response?.data);
      if (flat) {
        const per = firstMessagePerField(flat);
        const under = per.password ?? per.new_password;
        if (under) {
          setPassErr(under);
          inputRef.current?.focus();
          return;
        }
        const hint = firstValidationUserHint(flat);
        setPassErr(hint ? withApiSupportLine(hint, e) : withApiSupportLine("Проверьте пароль.", e));
        inputRef.current?.focus();
        return;
      }
      setPassErr(getUserFacingError(e, "Не удалось сохранить пароль."));
      inputRef.current?.focus();
    }
  });

  function submit() {
    const next = password.trim();
    if (next.length < 8) {
      setPassErr("Введите пароль не короче 8 символов.");
      inputRef.current?.focus();
      return;
    }
    if (!/[A-Za-zА-Яа-яЁё]/.test(password) || !/\d/.test(password)) {
      setPassErr("Пароль должен содержать буквы и цифры.");
      inputRef.current?.focus();
      return;
    }
    mut.mutate();
  }

  const loginLabel = login.trim() || "—";
  const describedBy = [passErr ? errorId : null, hintId].filter(Boolean).join(" ") || undefined;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !mut.isPending && onClose()}>
      <DialogContent
        className="max-w-sm overflow-hidden border border-[color-mix(in_srgb,var(--salec-color-action-primary)_15%,transparent)] shadow-xl overscroll-contain"
        showCloseButton
      >
        <DialogHeader className="gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--salec-color-action-primary-hover)]/10 text-[var(--salec-color-soft-on-success)]">
              <KeyRound className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 space-y-1">
              <DialogTitle className="text-pretty text-base leading-snug">Смена пароля</DialogTitle>
              <DialogDescription className="truncate text-sm text-muted-foreground">
                Логин:{" "}
                <span className="font-medium text-foreground" translate="no">
                  {loginLabel}
                </span>
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!mut.isPending) submit();
          }}
        >
          <div className="grid gap-1.5">
            <label htmlFor={fieldId} className="text-xs font-medium text-slate-600">
              Новый пароль
            </label>
            <div
              className={cn(
                "relative rounded-lg transition-[box-shadow,border-color] duration-150",
                "focus-within:ring-3 focus-within:ring-[color-mix(in_srgb,var(--salec-color-soft-success)_20%,transparent)]"
              )}
            >
              <Input
                ref={inputRef}
                id={fieldId}
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (passErr) setPassErr(null);
                }}
                autoComplete="new-password"
                spellCheck={false}
                name="new-password"
                placeholder="Минимум 8 символов, буквы и цифры…"
                aria-invalid={passErr ? true : undefined}
                aria-describedby={describedBy}
                className="pr-11"
                disabled={mut.isPending}
              />
              <button
                type="button"
                tabIndex={0}
                className={cn(
                  "absolute right-1 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md",
                  "text-slate-400 transition-colors duration-150",
                  "hover:bg-slate-100 hover:text-slate-700",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color-mix(in_srgb,var(--salec-color-soft-success)_40%,transparent)]",
                  "touch-manipulation [-webkit-tap-highlight-color:transparent]",
                  "disabled:pointer-events-none disabled:opacity-50"
                )}
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Скрыть пароль" : "Показать пароль"}
                aria-pressed={showPassword}
                disabled={mut.isPending}
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
            <p id={hintId} className="text-[11px] leading-snug text-muted-foreground">
              Пароль хранится в зашифрованном виде. После сохранения окно закроется.
            </p>
            {passErr ? (
              <p id={errorId} className="text-sm text-destructive" role="alert" aria-live="polite">
                {passErr}
              </p>
            ) : null}
          </div>

          <DialogFooter className="gap-2 sm:gap-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={mut.isPending}>
              Отмена
            </Button>
            <Button
              type="submit"
              className="min-w-[7.5rem] bg-[var(--salec-color-action-primary)] hover:bg-[var(--salec-color-action-primary-hover)] focus-visible:ring-[color-mix(in_srgb,var(--salec-color-soft-success)_40%,transparent)]"
              disabled={mut.isPending}
            >
              {mut.isPending ? (
                <span className="inline-flex items-center gap-1.5">
                  <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
                  Сохранение…
                </span>
              ) : (
                "Сохранить"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
