"use client";

/**
 * Bearer JWT bilan /api/.../content rasmlarini yuklash.
 * Oddiy <img src="/api/..."> Authorization yubormaydi.
 * Token hali yo‘q bo‘lsa so‘rov yuborilmaydi (aks holda 401 → «Фото недоступно»).
 */
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuthStore } from "@/lib/auth-store";
import { cn } from "@/lib/utils";

type Props = {
  src: string | null | undefined;
  alt?: string;
  className?: string;
  /** API path uchun thumb=1 qo‘shish (grid). */
  thumb?: boolean;
  fallbackSrc?: string;
  onClick?: () => void;
};

function isPublicOrBlobUrl(src: string): boolean {
  return (
    src.startsWith("blob:") ||
    src.startsWith("data:") ||
    src.startsWith("http://") ||
    src.startsWith("https://")
  );
}

function withThumb(src: string, thumb: boolean): string {
  if (!thumb || isPublicOrBlobUrl(src)) return src;
  if (/[?&]thumb=1(?:&|$)/.test(src)) return src;
  return src.includes("?") ? `${src}&thumb=1` : `${src}?thumb=1`;
}

export function AuthPhotoImg({
  src,
  alt = "",
  className,
  thumb = false,
  fallbackSrc,
  onClick
}: Props) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const requestSrc = src ? withThumb(src, thumb) : "";
  const publicSrc = Boolean(requestSrc && isPublicOrBlobUrl(requestSrc));
  const [url, setUrl] = useState<string | null>(() => (publicSrc ? requestSrc : null));
  const [failed, setFailed] = useState(() => !requestSrc);

  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;
    if (!requestSrc) return;
    if (publicSrc) return;
    // JWT yo‘q — 401 yubormaslik (keyin token kelganda effect qayta ishlaydi)
    if (!accessToken) return;
    void (async () => {
      try {
        const res = await api.get<Blob>(requestSrc, {
          responseType: "blob",
          headers: { Accept: "image/jpeg,image/png,image/webp,image/*,*/*" }
        });
        const blob = res.data as Blob;
        if (!blob || blob.size === 0) {
          if (!cancelled) setFailed(true);
          return;
        }
        const type = (blob.type || "").toLowerCase();
        if (type.includes("application/json") || type.startsWith("text/")) {
          if (!cancelled) setFailed(true);
          return;
        }
        objectUrl = URL.createObjectURL(blob);
        if (!cancelled) {
          setFailed(false);
          setUrl(objectUrl);
        }
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [requestSrc, publicSrc, accessToken]);

  if (!url) {
    if (failed && fallbackSrc) {
      return (
        // eslint-disable-next-line @next/next/no-img-element -- static fallback
        <img src={fallbackSrc} alt={alt} className={cn("object-cover", className)} draggable={false} />
      );
    }
    return (
      <div
        className={cn("flex items-center justify-center bg-muted text-muted-foreground", className)}
        aria-label={failed ? "Нет фото" : "Загрузка фото"}
      />
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element -- auth blob URL
    <img
      src={url}
      alt={alt}
      className={cn("object-cover", className, onClick ? "cursor-pointer" : undefined)}
      draggable={false}
      onClick={onClick}
    />
  );
}
