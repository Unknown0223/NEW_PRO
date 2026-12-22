"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Loader2, X } from "lucide-react";
import { useState } from "react";
import { api } from "@/lib/api";
import { useAuthStore } from "@/lib/auth-store";
import { STALE } from "@/lib/query-stale";
import { Button } from "@/components/ui/button";
import {
  KIND_LABELS,
  statusLabel
} from "@/components/settings/ai-quota-requests.pure";

type RequestItem = {
  id: number;
  kind: "ask" | "write" | "voice" | "export";
  currentLimit: number;
  requestedLimit: number;
  note?: string;
  status: "pending" | "approved" | "rejected";
  user?: { id: number; login: string | null };
  createdAt: string;
};

type Response = { items?: RequestItem[]; canDecide?: boolean };

/**
 * «Chegara so‘rovlari» — admin uchun (Faza 2.2).
 *
 * Tasdiqlanganda xodimga 30 kunlik shaxsiy chegara yoziladi.
 */
export function AiQuotaRequestsCard({ status = "pending" }: { status?: "pending" | "approved" | "rejected" }) {
  const slug = useAuthStore((s) => s.tenantSlug);
  const qc = useQueryClient();
  const [error, setError] = useState("");

  const query = useQuery({
    queryKey: ["ai-quota-requests", slug, status],
    enabled: Boolean(slug),
    staleTime: STALE.profile,
    queryFn: async () => {
      const { data } = await api.get<Response>(`/api/${slug}/ai/quota-requests`, { params: { status } });
      return data;
    }
  });

  const decide = useMutation({
    mutationFn: async ({ id, decision }: { id: number; decision: "approve" | "reject" }) => {
      await api.post(`/api/${slug}/ai/quota-requests/${id}/decision`, { decision });
    },
    onSuccess: () => {
      setError("");
      void qc.invalidateQueries({ queryKey: ["ai-quota-requests", slug] });
      void qc.invalidateQueries({ queryKey: ["ai-history"] });
    },
    onError: () => setError("Qarorni saqlab bo‘lmadi — qayta urinib ko‘ring")
  });

  const items = query.data?.items ?? [];
  const canDecide = Boolean(query.data?.canDecide);

  if (query.isLoading) {
    return (
      <div className="rounded-xl border border-border bg-card p-4 text-xs text-muted-foreground">
        <Loader2 className="mx-auto h-4 w-4 animate-spin" />
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <h2 className="mb-2 text-sm font-semibold">Chegara so‘rovlari ({items.length})</h2>
      {error ? <p className="mb-2 text-[11px] text-red-600">{error}</p> : null}
      {items.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          {status === "pending" ? "Kutilayotgan so‘rov yo‘q." : "Bu holatda so‘rov yo‘q."}
        </p>
      ) : (
        <ul className="space-y-1.5">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/50 px-3 py-2 text-xs"
            >
              <div className="min-w-0">
                <p className="font-medium">
                  {item.user?.login ?? "xodim"} · {KIND_LABELS[item.kind]}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {item.currentLimit} → {item.requestedLimit} · {statusLabel(item.status)}
                  {item.note ? ` · «${item.note}»` : ""}
                </p>
              </div>
              {canDecide && item.status === "pending" ? (
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    disabled={decide.isPending}
                    onClick={() => decide.mutate({ id: item.id, decision: "approve" })}
                  >
                    <Check className="mr-1 h-3.5 w-3.5" /> Tasdiqlash
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={decide.isPending}
                    onClick={() => decide.mutate({ id: item.id, decision: "reject" })}
                  >
                    <X className="mr-1 h-3.5 w-3.5" /> Rad etish
                  </Button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
