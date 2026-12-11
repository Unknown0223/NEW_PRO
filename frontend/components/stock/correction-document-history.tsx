import { formatNumberGrouped } from "@/lib/format-numbers";

export type CorrectionHistoryLine = { product_id: number; name?: string; qty_delta: string };

export type CorrectionHistoryEvent = {
  id: number;
  action: string;
  created_at: string;
  actor_name: string | null;
  payload: {
    before?: CorrectionHistoryLine[];
    after?: CorrectionHistoryLine[];
    lines?: CorrectionHistoryLine[];
    warehouse_name_before?: string | null;
    warehouse_name_after?: string | null;
    comment_before?: string | null;
    comment_after?: string | null;
  };
};

function historyTitle(action: string): string {
  if (action.endsWith(".updated")) return "Изменено";
  if (action.endsWith(".move_warehouse")) return "Склад изменён";
  return "Создано";
}

function formatDateTimeRu(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const pad = (x: number) => String(x).padStart(2, "0");
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function CorrectionHistoryList({ events }: { events: CorrectionHistoryEvent[] }) {
  return (
    <div className="space-y-3">
      {events.map((event) => (
        <article key={event.id} className="rounded-lg border p-3 text-sm">
          <p className="font-medium">
            {historyTitle(event.action)} · {formatDateTimeRu(event.created_at)} · {event.actor_name ?? "—"}
          </p>
          {event.payload.warehouse_name_before &&
          event.payload.warehouse_name_after &&
          event.payload.warehouse_name_before !== event.payload.warehouse_name_after ? (
            <p className="text-muted-foreground">
              Склад: {event.payload.warehouse_name_before} → {event.payload.warehouse_name_after}
            </p>
          ) : null}
          <HistoryBody event={event} />
        </article>
      ))}
    </div>
  );
}

function HistoryBody({ event }: { event: CorrectionHistoryEvent }) {
  const before = new Map((event.payload.before ?? event.payload.lines ?? []).map((line) => [line.product_id, line]));
  const after = event.payload.after ?? [];
  if (!before.size && after.length === 0) return null;
  const ids = [...new Set([...before.keys(), ...after.map((line) => line.product_id)])];
  return (
    <ul className="text-muted-foreground mt-2 space-y-1">
      {ids.map((id) => {
        const prev = before.get(id);
        const next = after.find((line) => line.product_id === id);
        const name = next?.name || prev?.name || String(id);
        const from = formatNumberGrouped(prev?.qty_delta ?? "0", { maxFractionDigits: 3 });
        if (!event.payload.after) return <li key={id}>{name}: {from}</li>;
        const to = formatNumberGrouped(next?.qty_delta ?? "0", { maxFractionDigits: 3 });
        return (
          <li key={id}>
            {name}: {from} → {to}
          </li>
        );
      })}
    </ul>
  );
}
