"use client";

import { useQuery } from "@tanstack/react-query";
import { History, Loader2 } from "lucide-react";
import { api } from "@/lib/api";
import { STALE } from "@/lib/query-stale";

type HistoryItem = {
  id: number;
  label: string;
  question?: string;
  tools: string[];
  createdAt: string;
  actor: { id: number | null; login: string | null };
};

type HistoryResponse = { items?: HistoryItem[]; total?: number };

function timeOf(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("uz-UZ", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  });
}

/**
 * «Oxirgi foydalanish» kartasi (Sozlamalar → AI yordamchi).
 *
 * Admin oxirgi 10 yozuvni ko‘radi: kim, qachon va nima so‘radi/tasdiqladi.
 * To‘liq jurnal — «AI jurnali» sahifasida.
 */
export function AiAssistantUsageCard({ slug }: { slug: string | null }) {
  const query = useQuery({
    queryKey: ["ai-history-recent", slug],
    enabled: Boolean(slug),
    staleTime: STALE.profile,
    queryFn: async () => {
      const { data } = await api.get<HistoryResponse>(`/api/${slug}/ai/history`, {
        params: { limit: 10 }
      });
      return data;
    }
  });

  const items = query.data?.items ?? [];

  return (
    <section className="rounded-xl border border-border bg-card p-5 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <History className="h-4 w-4 text-primary" /> Oxirgi foydalanish
        </h2>
        {query.isFetching ? <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" /> : null}
      </div>

      {items.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          {query.isLoading ? "Yuklanmoqda…" : "Hozircha yozuv yo‘q — yordamchi hali ishlatilmagan."}
        </p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex items-start justify-between gap-3 rounded-lg bg-muted/50 px-3 py-2"
            >
              <div className="min-w-0">
                <p className="text-[12px] font-medium">
                  {item.label}
                  {item.question ? (
                    <span className="font-normal text-muted-foreground"> · «{item.question}»</span>
                  ) : item.tools.length ? (
                    <span className="font-mono text-[11px] font-normal text-muted-foreground">
                      {" "}
                      · {item.tools.slice(0, 2).join(", ")}
                    </span>
                  ) : null}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {item.actor.login ?? (item.actor.id ? `#${item.actor.id}` : "tizim")}
                </p>
              </div>
              <span className="shrink-0 text-[11px] text-muted-foreground">{timeOf(item.createdAt)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
