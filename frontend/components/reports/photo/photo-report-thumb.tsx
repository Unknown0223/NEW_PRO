"use client";

import { Camera } from "lucide-react";
import { AuthPhotoImg } from "@/components/media/auth-photo-img";
import { cn } from "@/lib/utils";

type Props = {
  src: string | null;
  alt?: string;
  className?: string;
  onClick?: () => void;
};

export function PhotoReportThumb({ src, alt = "", className, onClick }: Props) {
  if (!src) {
    return (
      <div
        className={cn("flex items-center justify-center bg-muted text-muted-foreground", className)}
        aria-label="Нет фото"
      >
        <Camera className="h-6 w-6 opacity-50" />
      </div>
    );
  }
  return <AuthPhotoImg key={src} src={src} alt={alt} className={className} onClick={onClick} />;
}
