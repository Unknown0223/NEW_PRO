"use client";

/**
 * /forbidden?from=Пользователи — 403 ruxsat yo‘q sahifasi.
 * Presentation only — ACL / redirect rules unchanged.
 */
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Forbidden403 } from "@/components/access/forbidden-403";

function ForbiddenContent() {
  const from = useSearchParams().get("from") ?? undefined;

  return (
    <div data-slot="forbidden-page" data-state="forbidden">
      <Forbidden403
        deniedPage={from}
        homePath="/dashboard"
        onRequestAccess={async () => {
          window.location.assign("/access");
        }}
      />
    </div>
  );
}

export default function ForbiddenPage() {
  return (
    <Suspense fallback={null}>
      <ForbiddenContent />
    </Suspense>
  );
}
