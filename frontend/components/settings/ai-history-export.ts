"use client";

/**
 * AI tarixini faylga chiqarish (xlsx/csv).
 *
 * Yuklab olish Authorization sarlavhasini talab qiladi — shuning uchun
 * `fetch` + blob orqali (oddiy `<a download>` token yubormaydi).
 */
import { apiBaseURL } from "@/lib/api";
import { useAuthStore } from "@/lib/auth-store";
import { readPersistedAuth } from "@/lib/persisted-auth";

export async function downloadAiHistory(
  path: string,
  filename = "ai-tarix.xlsx"
): Promise<{ ok: boolean; error?: string }> {
  try {
    const token = useAuthStore.getState().accessToken ?? readPersistedAuth().accessToken;
    const base = apiBaseURL || "";
    const url = `${base}${path.startsWith("/") ? "" : "/"}${path}`;
    const res = await fetch(url, {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      credentials: "include"
    });
    if (!res.ok) {
      return {
        ok: false,
        error: res.status === 403 ? "Bu amal uchun ruxsat yo‘q" : "Eksport qilib bo‘lmadi"
      };
    }
    const blob = await res.blob();
    const href = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = href;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(href);
    return { ok: true };
  } catch {
    return { ok: false, error: "Tarmoq xatosi — qayta urinib ko‘ring" };
  }
}
