"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";

export type Favorite = { id: number; label: string; question: string; createdAt: string };

/**
 * Sevimli so‘rovlar (Faza 3.2) — serverda saqlanadi, akkauntga bog‘langan.
 */
export function useAssistantFavorites(slug: string | null) {
  const [items, setItems] = useState<Favorite[]>([]);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!slug) return;
    try {
      const { data } = await api.get<{ items?: Favorite[] }>(`/api/${slug}/ai/favorites`);
      setItems(data.items ?? []);
    } catch {
      /* jim — chat ishlashda davom etadi */
    }
  }, [slug]);

  useEffect(() => {
    void load();
  }, [load]);

  const save = useCallback(
    async (question: string): Promise<string> => {
      if (!slug || !question.trim()) return "";
      setBusy(true);
      try {
        await api.post(`/api/${slug}/ai/favorites`, { question });
        await load();
        return "Savol sevimlilarga saqlandi";
      } catch (err) {
        const status = (err as { response?: { status?: number } })?.response?.status;
        return status === 409 ? "Bu savol allaqachon saqlangan" : "Saqlab bo‘lmadi";
      } finally {
        setBusy(false);
      }
    },
    [slug, load]
  );

  const remove = useCallback(
    async (id: number) => {
      if (!slug) return;
      setBusy(true);
      try {
        await api.delete(`/api/${slug}/ai/favorites/${id}`);
        setItems((prev) => prev.filter((item) => item.id !== id));
      } catch {
        /* jim */
      } finally {
        setBusy(false);
      }
    },
    [slug]
  );

  return { items, busy, save, remove, reload: load };
}
