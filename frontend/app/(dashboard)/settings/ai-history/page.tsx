"use client";

import { AiHistoryWorkspace } from "@/components/settings/ai-history-workspace";
import { usePermissions } from "@/lib/use-permissions";

/**
 * Sozlamalar → «AI jurnali».
 *
 * `assistant.chat` ruxsati bo‘lsa ochiladi: admin butun jamoani,
 * oddiy foydalanuvchi faqat o‘z yozuvlarini ko‘radi.
 */
export default function AiHistoryPage() {
  const perms = usePermissions();

  if (perms.isLoading) {
    return <div className="p-6 text-sm text-muted-foreground">Yuklanmoqda…</div>;
  }

  if (!perms.hasAny("assistant.chat.view", "assistant.history.view")) {
    return (
      <div className="p-6 text-sm text-muted-foreground">
        Bu sahifa faqat yordamchi ruxsati bor xodimlar uchun.
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl p-4 sm:p-6">
      <AiHistoryWorkspace />
    </div>
  );
}
