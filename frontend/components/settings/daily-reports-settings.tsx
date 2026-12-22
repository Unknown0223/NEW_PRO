"use client";

import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/lib/auth-store";
import { api } from "@/lib/api";
import { getUserFacingError } from "@/lib/error-utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

type Settings = {
  enabled: boolean;
  hasBotToken: boolean;
  tokenTail: string;
  chatIds: string[];
  kassaTime: string;
  salesTime: string;
  lastKassaDate: string;
  lastSalesDate: string;
};

type Draft = {
  enabled: boolean;
  botToken: string;
  clearBotToken: boolean;
  chatIds: string;
  kassaTime: string;
  salesTime: string;
};

function toDraft(settings: Settings): Draft {
  return {
    enabled: settings.enabled,
    botToken: "",
    clearBotToken: false,
    chatIds: settings.chatIds.join("\n"),
    kassaTime: settings.kassaTime,
    salesTime: settings.salesTime
  };
}

export function DailyReportsSettings() {
  const tenantSlug = useAuthStore((s) => s.tenantSlug);
  const qc = useQueryClient();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ["daily-reports", tenantSlug],
    enabled: Boolean(tenantSlug),
    queryFn: async () => {
      const { data } = await api.get<{ settings: Settings }>(`/api/${tenantSlug}/settings/daily-reports`);
      return data.settings;
    }
  });

  const view = draft ?? (query.data ? toDraft(query.data) : null);

  const save = useMutation({
    mutationFn: async (body: Draft) => {
      const { data } = await api.put<{ settings: Settings }>(`/api/${tenantSlug}/settings/daily-reports`, {
        enabled: body.enabled,
        botToken: body.botToken,
        clearBotToken: body.clearBotToken,
        chatIds: body.chatIds.split(/[\s,;]+/).map((s) => s.trim()).filter(Boolean),
        kassaTime: body.kassaTime,
        salesTime: body.salesTime
      });
      return data.settings;
    },
    onSuccess: async (settings) => {
      setDraft(toDraft(settings));
      setMsg("Saqlandi.");
      setErr(null);
      await qc.invalidateQueries({ queryKey: ["daily-reports", tenantSlug] });
    },
    onError: (e) => {
      setErr(getUserFacingError(e));
      setMsg(null);
    }
  });

  const sendNow = useMutation({
    mutationFn: async () => {
      await api.post(`/api/${tenantSlug}/settings/daily-reports/send`, { report: "both" });
    },
    onSuccess: async () => {
      setMsg("Hisobotlar guruhga yuborildi.");
      setErr(null);
      await qc.invalidateQueries({ queryKey: ["daily-reports", tenantSlug] });
    },
    onError: (e) => {
      setErr(getUserFacingError(e));
      setMsg(null);
    }
  });

  if (!tenantSlug) return null;
  if (query.isLoading || !view) return <p className="text-sm text-muted-foreground">Yuklanmoqda…</p>;
  if (query.isError) return <p className="text-sm text-destructive">{getUserFacingError(query.error)}</p>;

  const tokenHint = query.data?.hasBotToken
    ? `Token saqlangan, oxiri ${query.data.tokenTail}`
    : "Token hali kiritilmagan";

  return (
    <form
      className="mx-auto flex max-w-xl flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        setMsg(null);
        save.mutate(view);
      }}
    >
      <div>
        <h1 className="text-lg font-medium">Kunlik hisobotlar</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Har kuni belgilangan vaqtda kassa va savdo jadvallari Telegram guruhga rasm (PNG) sifatida
          tushadi; savdo bilan birga ZP dashboard Excel ham ketadi. Ish haftasi 6 kun: dushanba
          ertalab shanba yuboriladi, yakshanba tushmaydi.
        </p>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={view.enabled}
          onChange={(e) => setDraft({ ...view, enabled: e.target.checked })}
        />
        Avtomatik yuborish yoqilgan
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Bot tokeni
        <input
          className="rounded-md border bg-background px-3 py-2"
          type="password"
          autoComplete="off"
          value={view.botToken}
          placeholder={tokenHint}
          onChange={(e) => setDraft({ ...view, botToken: e.target.value, clearBotToken: false })}
        />
      </label>
      {query.data?.hasBotToken ? (
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={view.clearBotToken}
            onChange={(e) => setDraft({ ...view, clearBotToken: e.target.checked, botToken: "" })}
          />
          Saqlangan tokenni o‘chirish
        </label>
      ) : null}
      <label className="flex flex-col gap-1 text-sm">
        Guruh ID lari
        <textarea
          className="min-h-24 rounded-md border bg-background px-3 py-2"
          value={view.chatIds}
          placeholder="-1001234567890"
          onChange={(e) => setDraft({ ...view, chatIds: e.target.value })}
        />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1 text-sm">
          Kassa hisoboti
          <input
            className="rounded-md border bg-background px-3 py-2"
            type="time"
            value={view.kassaTime}
            onChange={(e) => setDraft({ ...view, kassaTime: e.target.value })}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Savdo hisoboti
          <input
            className="rounded-md border bg-background px-3 py-2"
            type="time"
            value={view.salesTime}
            onChange={(e) => setDraft({ ...view, salesTime: e.target.value })}
          />
        </label>
      </div>
      {query.data?.lastKassaDate || query.data?.lastSalesDate ? (
        <p className="text-sm text-muted-foreground">
          Oxirgi yuborilgan kun: kassa {query.data.lastKassaDate || "—"}, savdo {query.data.lastSalesDate || "—"}.
        </p>
      ) : null}
      {msg ? <p className="text-sm">{msg}</p> : null}
      {err ? <p className="text-sm text-destructive">{err}</p> : null}
      <div className="flex gap-2">
        <Button type="submit" disabled={save.isPending}>
          Saqlash
        </Button>
        <Button type="button" variant="outline" disabled={sendNow.isPending} onClick={() => sendNow.mutate()}>
          Hozir yuborish
        </Button>
      </div>
    </form>
  );
}
