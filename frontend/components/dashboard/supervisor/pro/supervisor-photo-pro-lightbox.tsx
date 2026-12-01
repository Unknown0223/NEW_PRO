"use client";

import {
  ChevronLeft,
  ChevronRight,
  Download,
  Maximize2,
  Minimize2,
  X
} from "lucide-react";
import { useEffect, useState } from "react";
import { AuthPhotoImg } from "@/components/media/auth-photo-img";
import { api } from "@/lib/api";

export type SupervisorPhotoProItem = {
  id: number;
  caption: string;
  clientName: string;
  category: string;
  createdAt: string;
  imageUrl: string;
  agentName?: string;
  city?: string | null;
};

export const supervisorPhotoProFallback =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360"><rect width="100%" height="100%" fill="#dfe8f3"/><g fill="#9db1c9" font-family="sans-serif" font-size="16" text-anchor="middle"><text x="50%" y="49%">Фото недоступно</text></g></svg>'
  );

export function formatSupervisorPhotoProTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
}

export function SupervisorPhotoProLightbox({
  photos,
  index,
  agentName,
  dateLabel,
  onClose,
  onNavigate
}: {
  photos: SupervisorPhotoProItem[];
  index: number;
  agentName: string;
  dateLabel: string;
  onClose: () => void;
  onNavigate: (next: number) => void;
}) {
  const [zoomPhotoId, setZoomPhotoId] = useState<number | null>(null);
  const active = photos[index];
  const zoomed = active != null && zoomPhotoId === active.id;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        if (zoomed) setZoomPhotoId(null);
        else onClose();
        return;
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        setZoomPhotoId(null);
        onNavigate((index - 1 + photos.length) % photos.length);
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        setZoomPhotoId(null);
        onNavigate((index + 1) % photos.length);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [index, onClose, onNavigate, photos.length, zoomed]);

  if (!active) return null;
  const toggleZoom = () => setZoomPhotoId((id) => (id === active.id ? null : active.id));

  return (
    <div
      className="photo-lightbox"
      role="dialog"
      aria-modal="true"
      aria-label="Просмотр фото"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="lightbox-stage">
        <button
          type="button"
          className="lightbox-zoom"
          onClick={toggleZoom}
          aria-label={zoomed ? "Уменьшить" : "Увеличить"}
        >
          {zoomed ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
        </button>
        <AuthPhotoImg
          key={active.id}
          src={active.imageUrl}
          alt={active.caption}
          className={`lightbox-img${zoomed ? " zoomed" : ""}`}
          fallbackSrc={supervisorPhotoProFallback}
          onClick={toggleZoom}
        />
        {photos.length > 1 ? (
          <>
            <button
              type="button"
              className="lightbox-nav prev"
              onClick={() => {
                setZoomPhotoId(null);
                onNavigate((index - 1 + photos.length) % photos.length);
              }}
              aria-label="Предыдущее"
            >
              <ChevronLeft size={20} />
            </button>
            <button
              type="button"
              className="lightbox-nav next"
              onClick={() => {
                setZoomPhotoId(null);
                onNavigate((index + 1) % photos.length);
              }}
              aria-label="Следующее"
            >
              <ChevronRight size={20} />
            </button>
          </>
        ) : null}
        <div className="lightbox-counter">
          {index + 1} / {photos.length}
        </div>
      </div>
      <aside className="lightbox-meta">
        <div className="lightbox-head">
          <span className="photo-badge" style={{ position: "static" }}>
            {active.category}
          </span>
          <button
            type="button"
            className="lightbox-close-btn"
            onClick={onClose}
            aria-label="Закрыть просмотр"
          >
            <X size={18} />
          </button>
        </div>
        <h3>{active.clientName}</h3>
        <p>{active.caption}</p>
        <div className="lightbox-rows">
          <div>
            <span>Агент</span>
            <b>{agentName}</b>
          </div>
          <div>
            <span>Дата снимка</span>
            <b>
              {formatSupervisorPhotoProTime(active.createdAt)} · {dateLabel}
            </b>
          </div>
          <div>
            <span>Тип / подпись</span>
            <b>{active.category}</b>
          </div>
          <div>
            <span>№ снимка</span>
            <b>#{active.id}</b>
          </div>
        </div>
        <div className="lightbox-actions">
          <button
            type="button"
            className="lightbox-download"
            onClick={() => {
              void (async () => {
                try {
                  const res = await api.get<Blob>(active.imageUrl, {
                    responseType: "blob",
                    headers: { Accept: "image/jpeg,image/png,image/webp,image/*,*/*" }
                  });
                  const blob = res.data as Blob;
                  if (!blob?.size) return;
                  const url = URL.createObjectURL(blob);
                  window.open(url, "_blank", "noopener,noreferrer");
                  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
                } catch {
                  /* ignore */
                }
              })();
            }}
          >
            <Download size={14} /> Открыть в полном размере
          </button>
        </div>
      </aside>
    </div>
  );
}
