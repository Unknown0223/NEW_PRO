"use client";

import { useState } from "react";
import { Download, FileSpreadsheet } from "lucide-react";
import { assistantExportError, hintFromUnknown } from "@/components/assistant/assistant-errors";
import type { AiExportLink } from "@/components/assistant/types";
import { apiBaseURL } from "@/lib/api";
import { useAuthStore } from "@/lib/auth-store";
import { readPersistedAuth } from "@/lib/persisted-auth";

export function ExportButton({ data }: { data: AiExportLink }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const download = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const token = useAuthStore.getState().accessToken ?? readPersistedAuth().accessToken;
      const base = apiBaseURL || "";
      const url = data.url.startsWith("http")
        ? data.url
        : `${base}${data.url.startsWith("/") ? "" : "/"}${data.url}`;
      const res = await fetch(url, {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        credentials: "include"
      });
      if (!res.ok) {
        setError(assistantExportError({ status: res.status }));
        return;
      }
      const blob = await res.blob();
      const href = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = href;
      a.download = `ai-export.${data.format}`;
      a.click();
      URL.revokeObjectURL(href);
    } catch (err) {
      setError(assistantExportError({ ...hintFromUnknown(err), network: true }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-3">
      <button
        type="button"
        disabled={busy}
        onClick={() => void download()}
        className="group flex w-full items-center gap-3 rounded-2xl border border-[#bfe4dc] bg-[var(--ai-teal-soft)] p-3 text-left transition-colors hover:border-[var(--ai-teal)] disabled:opacity-60"
      >
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#0f9d89] text-white">
          <FileSpreadsheet size={17} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[12px] font-semibold text-[var(--ai-text)]">
            Excel / CSV eksport tayyor
          </span>
          <span className="block truncate text-[10px] text-[var(--ai-muted)]">
            {data.format.toUpperCase()} · {data.rows} qator
            {data.truncated ? " · cheklangan" : ""}
          </span>
        </span>
        <span className="flex items-center gap-1 text-[11px] font-semibold text-[var(--ai-teal)]">
          <Download size={13} /> {busy ? "Yuklanmoqda…" : "Yuklab olish"}
        </span>
      </button>
      {error ? (
        <p className="mt-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-700 dark:border-red-900/40 dark:bg-red-950/40 dark:text-red-200">
          {error}
        </p>
      ) : null}
    </div>
  );
}
