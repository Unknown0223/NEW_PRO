"use client";

import { useQuery } from "@tanstack/react-query";
import { Activity, Loader2, Users } from "lucide-react";
import { useState } from "react";
import { api } from "@/lib/api";
import { useAuthStore } from "@/lib/auth-store";
import { STALE } from "@/lib/query-stale";
import { Button } from "@/components/ui/button";

type TeamUser = {
  id: number | null;
  login: string;
  ask: number;
  confirm: number;
  export: number;
  denied: number;
  total: number;
  share: number;
  lastAt: string | null;
};

type Response = {
  period?: { days: number };
  totals?: { ask: number; confirm: number; export: number; denied: number };
  users?: TeamUser[];
  daily?: Array<{ date: string; ask: number; confirm: number }>;
  activeUsers?: number;
};

function shortDate(iso: string): string {
  const [, month, day] = iso.split("-");
  return day && month ? `${day}.${month}` : iso;
}

/**
 * «Jamoa sarfi» — kim qancha foydalangan (Faza 3.1).
 *
 * 7 yoki 30 kunlik davr; jadval, kunlik ustunlar va eng faol xodim.
 */
export function AiTeamUsageCard() {
  const slug = useAuthStore((s) => s.tenantSlug);
  const [days, setDays] = useState<7 | 30>(7);

  const query = useQuery({
    queryKey: ["ai-team-usage", slug, days],
    enabled: Boolean(slug),
    staleTime: STALE.profile,
    queryFn: async () => {
      const { data } = await api.get<Response>(`/api/${slug}/ai/team-usage`, { params: { days } });
      return data;
    }
  });

  const users = query.data?.users ?? [];
  const totals = query.data?.totals;
  const daily = query.data?.daily ?? [];
  const maxDaily = Math.max(1, ...daily.map((d) => d.ask + d.confirm));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <Users className="h-4 w-4 text-primary" /> Jamoa sarfi
        </h2>
        <div className="flex items-center gap-1.5">
          <Button type="button" size="sm" variant={days === 7 ? "default" : "outline"} onClick={() => setDays(7)}>
            7 kun
          </Button>
          <Button type="button" size="sm" variant={days === 30 ? "default" : "outline"} onClick={() => setDays(30)}>
            30 kun
          </Button>
        </div>
      </div>

      {query.isLoading ? (
        <div className="rounded-xl border border-border bg-card p-4 text-xs text-muted-foreground">
          <Loader2 className="mx-auto h-4 w-4 animate-spin" />
        </div>
      ) : (
        <>
          <div className="grid gap-2 sm:grid-cols-4">
            {[
              { label: "Savollar", value: totals?.ask ?? 0 },
              { label: "Tasdiqlangan", value: totals?.confirm ?? 0 },
              { label: "Eksport", value: totals?.export ?? 0 },
              { label: "Ruxsat yo‘q", value: totals?.denied ?? 0 }
            ].map((item) => (
              <div key={item.label} className="rounded-xl border border-border bg-card px-3 py-2">
                <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{item.label}</p>
                <p className="text-lg font-semibold">{item.value}</p>
              </div>
            ))}
          </div>

          {daily.length > 0 ? (
            <div className="rounded-xl border border-border bg-card p-3">
              <p className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                <Activity className="h-3 w-3" /> Kunlik dinamika
              </p>
              <div className="flex h-16 items-end gap-0.5">
                {daily.map((day) => {
                  const total = day.ask + day.confirm;
                  const height = Math.round((total / maxDaily) * 100);
                  return (
                    <div
                      key={day.date}
                      title={`${shortDate(day.date)}: ${day.ask} savol, ${day.confirm} tasdiq`}
                      className="flex-1 rounded-t bg-primary/70"
                      style={{ height: `${Math.max(total ? 8 : 2, height)}%` }}
                    />
                  );
                })}
              </div>
            </div>
          ) : null}

          <div className="overflow-x-auto rounded-xl border border-border bg-card">
            <table className="w-full text-left text-xs">
              <thead className="bg-muted/50 text-[11px] text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">Xodim</th>
                  <th className="px-3 py-2 font-medium">Savol</th>
                  <th className="px-3 py-2 font-medium">Tasdiq</th>
                  <th className="px-3 py-2 font-medium">Eksport</th>
                  <th className="px-3 py-2 font-medium">Rad</th>
                  <th className="px-3 py-2 font-medium">Ulush</th>
                </tr>
              </thead>
              <tbody>
                {users.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-3 py-5 text-center text-muted-foreground">
                      Bu davrda foydalanish yo‘q
                    </td>
                  </tr>
                ) : (
                  users.map((user) => (
                    <tr key={`${user.id ?? "sys"}-${user.login}`} className="border-t border-border/60">
                      <td className="px-3 py-2 font-medium">{user.login}</td>
                      <td className="px-3 py-2">{user.ask}</td>
                      <td className="px-3 py-2">{user.confirm}</td>
                      <td className="px-3 py-2">{user.export}</td>
                      <td className="px-3 py-2">{user.denied}</td>
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-16 overflow-hidden rounded-full bg-muted">
                            <div className="h-full rounded-full bg-primary" style={{ width: `${user.share}%` }} />
                          </div>
                          <span className="text-[10.5px] text-muted-foreground">{user.share}%</span>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
