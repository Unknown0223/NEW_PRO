"use client";

import type { RefCallback } from "react";
import { UnlockFaceId, type UnlockStatus } from "@/components/ui/unlock-face-id";

type ArrowMeta = { rotate: number; x: string; y: string };

function unlockStatusOf(input: {
  outcome: "success" | "failure" | null;
  phase: "liveness" | "align" | "sending";
  serverBusy?: boolean;
}): UnlockStatus {
  if (input.outcome === "success") return "success";
  if (input.outcome === "failure") return "error";
  if (input.phase === "sending" || input.serverBusy || input.phase === "align") return "scanning";
  return "scanning";
}

type Props = {
  setVideoNode: RefCallback<HTMLVideoElement>;
  camError: string | null;
  ready: boolean;
  compact?: boolean;
  previewSize: string;
  ovalClass: string;
  vignette: string;
  outcome: "success" | "failure" | null;
  phase: "liveness" | "align" | "sending";
  arrow?: ArrowMeta;
  arrowDone: boolean;
  arrowWarm: boolean;
  facePresent?: boolean;
  progress?: number;
  serverBusy?: boolean;
};

export function FaceLivenessPreview({
  setVideoNode,
  camError,
  ready,
  compact,
  previewSize,
  ovalClass,
  vignette,
  outcome,
  phase,
  arrow,
  arrowDone,
  arrowWarm,
  facePresent,
  serverBusy
}: Props) {
  const showServer = phase === "sending" || Boolean(serverBusy);

  const showCenterIndicator =
    Boolean(outcome) ||
    showServer ||
    phase === "align" ||
    (phase === "liveness" && facePresent && !arrowDone);

  const unlockStatus = unlockStatusOf({ outcome, phase, serverBusy });

  return (
    <div
      className={`relative mx-auto w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-950 ${previewSize}`}
    >
      {camError ? (
        <div className="flex h-full min-h-[280px] items-center justify-center p-6 text-center text-sm text-amber-100">
          {camError}
        </div>
      ) : (
        <>
          <video
            ref={setVideoNode}
            className="h-full w-full object-cover [transform:scaleX(-1)]"
            autoPlay
            muted
            playsInline
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{ background: vignette }}
            aria-hidden
          />
          <div
            className={`pointer-events-none absolute rounded-[50%] border-[2.5px] shadow-[0_0_0_1px_rgba(15,23,42,0.3)] transition-colors duration-300 ${ovalClass} ${
              outcome === "failure"
                ? "border-red-400"
                : outcome === "success" || showServer
                  ? "border-[color-mix(in_srgb,var(--salec-color-action-primary)_90%,transparent)]"
                  : facePresent
                    ? "border-[color-mix(in_srgb,var(--salec-color-status-success)_45%,white)]"
                    : "border-white/80"
            }`}
            aria-hidden
          />
          {phase === "liveness" && arrow && !outcome && !showServer ? (
            <div
              className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-1/2"
              style={{ left: arrow.x, top: arrow.y }}
              aria-hidden
            >
              <span
                className={`flex items-center justify-center rounded-full text-white shadow-lg ring-4 transition-colors duration-200 ${
                  compact ? "h-16 w-16" : "h-14 w-14"
                } ${
                  arrowDone
                    ? "bg-[var(--salec-color-status-success)] ring-[color-mix(in_srgb,var(--salec-color-status-success)_50%,transparent)]"
                    : arrowWarm
                      ? "scale-110 bg-[var(--salec-color-action-primary)] ring-[color-mix(in_srgb,var(--salec-color-soft-success)_40%,transparent)]"
                      : "animate-pulse bg-[var(--salec-color-action-primary)]/95 shadow-teal-900/40 ring-white/30"
                }`}
              >
                {arrowDone ? (
                  <svg viewBox="0 0 24 24" className="h-8 w-8" fill="none">
                    <path
                      d="M5 13l4 4L19 7"
                      stroke="currentColor"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                ) : (
                  <svg
                    viewBox="0 0 24 24"
                    className="h-8 w-8"
                    fill="none"
                    style={{ transform: `rotate(${arrow.rotate}deg)` }}
                  >
                    <path
                      d="M5 12h12m0 0-5-5m5 5-5 5"
                      stroke="currentColor"
                      strokeWidth="2.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </span>
            </div>
          ) : null}

          {showCenterIndicator ? (
            <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-slate-950/40 text-white">
              <UnlockFaceId
                status={unlockStatus}
                size={compact ? 72 : 96}
                hideStatusText
                className="gap-0"
                errorMessage="Лицо не распознано"
                label="Сканирование лица"
              />
            </div>
          ) : null}

          {!ready && !outcome ? (
            <div className="absolute inset-0 flex items-center justify-center bg-slate-950/60 text-sm text-slate-200">
              Включаем камеру…
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
