"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { GroupedNumberInput } from "@/components/ui/grouped-number-input";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";
import { CorrectionErrorNotice, correctionApiMessage } from "@/components/stock/correction-error-notice";
import { formatNumberGrouped } from "@/lib/format-numbers";
import { cn } from "@/lib/utils";
import { CorrectionHistoryList, type CorrectionHistoryEvent } from "@/components/stock/correction-document-history";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

type DetailLine = {
  id: number;
  product_id: number;
  name: string;
  qty_before: string;
  qty_delta: string;
  price_unit: string | null;
  line_amount: string | null;
};

type Detail = {
  id: number;
  occurred_at: string;
  warehouse_id: number;
  warehouse_name: string;
  created_by_name: string | null;
  comment: string | null;
  currency: string;
  total_qty_delta: string;
  lines: DetailLine[];
};

type DraftLine = {
  product_id: number;
  name: string;
  qty_before: string;
  delta: string;
  price_unit: string | null;
};

function formatDateTimeRu(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const pad = (x: number) => String(x).padStart(2, "0");
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function parseDelta(raw: string): number | null {
  const n = Number.parseFloat(raw.trim().replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) && n !== 0 ? n : null;
}

function afterQty(beforeRaw: string, deltaRaw: string): string {
  if (!beforeRaw.trim()) return "—";
  const before = Number(beforeRaw);
  const delta = Number(String(deltaRaw).replace(/\s/g, "").replace(",", "."));
  if (!Number.isFinite(before) || !Number.isFinite(delta)) return "—";
  return formatNumberGrouped(before + delta, { maxFractionDigits: 3 });
}

export function CorrectionDocumentDialog({
  tenantSlug,
  documentId,
  canUpdate,
  canHistory,
  warehouses,
  onClose
}: {
  tenantSlug: string;
  documentId: number | null;
  canUpdate: boolean;
  canHistory: boolean;
  warehouses: { id: number; name: string }[];
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const open = documentId != null;
  const [editing, setEditing] = useState(false);
  const [pane, setPane] = useState<"lines" | "history">("lines");
  const [draft, setDraft] = useState<DraftLine[]>([]);
  const [comment, setComment] = useState("");
  const [warehouseId, setWarehouseId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [syncedDocKey, setSyncedDocKey] = useState("");

  const detailQ = useQuery({
    queryKey: ["stock-correction", tenantSlug, documentId],
    enabled: open,
    queryFn: async () => {
      const { data } = await api.get<Detail>(`/api/${tenantSlug}/stock/corrections/${documentId}`);
      return data;
    }
  });

  const historyQ = useQuery({
    queryKey: ["stock-correction-history", tenantSlug, documentId],
    enabled: open && canHistory && pane === "history",
    queryFn: async () => {
      const { data } = await api.get<{ data: CorrectionHistoryEvent[] }>(
        `/api/${tenantSlug}/stock/corrections/${documentId}/history`
      );
      return data.data;
    }
  });

  const searchQ = useQuery({
    queryKey: ["stock-correction-product-search", tenantSlug, search],
    enabled: editing && search.trim().length >= 2,
    queryFn: async () => {
      const params = new URLSearchParams({ search: search.trim(), limit: "12", is_active: "true" });
      const { data } = await api.get<{ data: { id: number; name: string }[] }>(
        `/api/${tenantSlug}/products?${params.toString()}`
      );
      return data.data ?? [];
    }
  });

  const doc = detailQ.data;
  const docKey = doc
    ? `${doc.id}:${doc.warehouse_id}:${doc.total_qty_delta}:${doc.comment ?? ""}:${doc.lines.map((line) => `${line.product_id}:${line.qty_delta}`).join(",")}`
    : "";
  if (doc && docKey !== syncedDocKey) {
    setSyncedDocKey(docKey);
    setEditing(false);
    setPane("lines");
    setSearch("");
    setFormError(null);
    setComment(doc.comment ?? "");
    setWarehouseId(doc.warehouse_id);
    setDraft(
      doc.lines.map((line) => ({
        product_id: line.product_id,
        name: line.name,
        qty_before: line.qty_before,
        delta: line.qty_delta,
        price_unit: line.price_unit
      }))
    );
  }

  const save = useMutation({
    mutationFn: async () => {
      const items = draft.flatMap((line) => {
        const delta = parseDelta(line.delta);
        if (delta == null) return [];
        return [
          {
            product_id: line.product_id,
            delta,
            price_unit: line.price_unit == null ? null : Number(line.price_unit)
          }
        ];
      });
      if (!items.length) throw new Error("Укажите количество хотя бы по одной позиции");
      await api.patch(`/api/${tenantSlug}/stock/corrections/${documentId}`, {
        warehouse_id: warehouseId ?? undefined,
        comment: comment.trim() || null,
        items
      });
    },
    onSuccess: async () => {
      setEditing(false);
      setFormError(null);
      await qc.invalidateQueries({ queryKey: ["stock-correction", tenantSlug, documentId] });
      await qc.invalidateQueries({ queryKey: ["stock-correction-history", tenantSlug, documentId] });
      await qc.invalidateQueries({ queryKey: ["stock-corrections", tenantSlug] });
    },
    onError: (error) => {
      const text = error instanceof Error ? error.message : "";
      setFormError(text.startsWith("Укажите") ? text : correctionApiMessage(error));
    }
  });

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl" showCloseButton>
        <DialogTitle>Корректировка склада</DialogTitle>
        <DialogDescription>
          {doc
            ? `${formatDateTimeRu(doc.occurred_at)} · ${doc.warehouse_name} · ${doc.created_by_name ?? "—"}`
            : "Документ"}
        </DialogDescription>

        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant={pane === "lines" ? "default" : "outline"} onClick={() => setPane("lines")}>
            Состав
          </Button>
          {canHistory ? (
            <Button
              type="button"
              size="sm"
              variant={pane === "history" ? "default" : "outline"}
              onClick={() => setPane("history")}
            >
              История
            </Button>
          ) : null}
          {canUpdate && pane === "lines" ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="ml-auto"
              onClick={() => {
                if (editing && doc) {
                  setDraft(
                    doc.lines.map((line) => ({
                      product_id: line.product_id,
                      name: line.name,
                      qty_before: line.qty_before,
                      delta: line.qty_delta,
                      price_unit: line.price_unit
                    }))
                  );
                  setComment(doc.comment ?? "");
                  setWarehouseId(doc.warehouse_id);
                  setSearch("");
                  setFormError(null);
                }
                setEditing((value) => !value);
              }}
            >
              {editing ? "Отмена" : "Изменить"}
            </Button>
          ) : null}
        </div>

        {detailQ.isError ? <CorrectionErrorNotice text={correctionApiMessage(detailQ.error)} /> : null}
        {detailQ.isLoading ? <p className="text-muted-foreground text-sm">Загрузка…</p> : null}

        {doc && pane === "lines" ? (
          <div className="space-y-3">
            {editing ? (
              <div className="space-y-1.5">
                <Label>Склад</Label>
                <select
                  className="border-input bg-background h-10 w-full max-w-xs rounded-md border px-3 text-sm"
                  value={String(warehouseId ?? doc.warehouse_id)}
                  onChange={(event) => setWarehouseId(Number(event.target.value))}
                >
                  {(warehouses.some((row) => row.id === doc.warehouse_id)
                    ? warehouses
                    : [{ id: doc.warehouse_id, name: doc.warehouse_name }, ...warehouses]
                  ).map((row) => (
                    <option key={row.id} value={String(row.id)}>
                      {row.name}
                    </option>
                  ))}
                </select>
                {(warehouseId ?? doc.warehouse_id) !== doc.warehouse_id ? (
                  <p className="text-muted-foreground text-xs">
                    Добавленное количество спишется со старого склада. Если свободного остатка не хватает, сохранение отменится и факты не изменятся.
                  </p>
                ) : null}
              </div>
            ) : null}
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="app-table-thead text-xs">
                  <tr>
                    <th className="px-3 py-2">Товар</th>
                    <th className="px-3 py-2 text-right">Было</th>
                    <th className="px-3 py-2 text-right">Δ</th>
                    <th className="px-3 py-2 text-right">Станет</th>
                    {editing ? <th className="px-3 py-2" /> : null}
                  </tr>
                </thead>
                <tbody>
                  {editing
                    ? draft.map((line) => (
                        <tr key={line.product_id} className="border-t border-border/50">
                          <td className="px-3 py-2">{line.name}</td>
                          <td className="px-3 py-2 text-right tabular-nums">
                            {formatNumberGrouped(
                              (warehouseId ?? doc.warehouse_id) === doc.warehouse_id ? line.qty_before : "",
                              { maxFractionDigits: 3 }
                            )}
                          </td>
                          <td className="px-3 py-2 text-right">
                            <GroupedNumberInput
                              allowNegative
                              className="ml-auto w-28 text-right"
                              value={line.delta}
                              onValueChange={(raw) =>
                                setDraft((rows) =>
                                  rows.map((row) =>
                                    row.product_id === line.product_id ? { ...row, delta: raw } : row
                                  )
                                )
                              }
                            />
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums">
                            {afterQty(
                              (warehouseId ?? doc.warehouse_id) === doc.warehouse_id ? line.qty_before : "",
                              line.delta
                            )}
                          </td>
                          <td className="px-3 py-2 text-right">
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                setDraft((rows) => rows.filter((row) => row.product_id !== line.product_id))
                              }
                            >
                              Убрать
                            </Button>
                          </td>
                        </tr>
                      ))
                    : (doc.lines ?? []).map((line) => (
                        <tr key={line.product_id} className="border-t border-border/50">
                          <td className="px-3 py-2">{line.name}</td>
                          <td className="px-3 py-2 text-right tabular-nums">
                            {formatNumberGrouped(line.qty_before, { maxFractionDigits: 3 })}
                          </td>
                          <td
                            className={cn(
                              "px-3 py-2 text-right tabular-nums",
                              Number(line.qty_delta) < 0 && "text-destructive"
                            )}
                          >
                            {formatNumberGrouped(line.qty_delta, { maxFractionDigits: 3 })}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums">
                            {afterQty(line.qty_before, line.qty_delta)}
                          </td>
                        </tr>
                      ))}
                </tbody>
              </table>
            </div>

            {editing ? (
              <div className="space-y-2">
                <Label>Добавить товар</Label>
                <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Название" />
                {searchQ.data && searchQ.data.length > 0 ? (
                  <div className="max-h-40 overflow-y-auto rounded-md border">
                    {searchQ.data.map((product) => (
                      <button
                        key={product.id}
                        type="button"
                        className="hover:bg-muted/60 block w-full px-3 py-1.5 text-left text-sm"
                        onClick={() => {
                          setDraft((rows) =>
                            rows.some((row) => row.product_id === product.id)
                              ? rows
                              : [...rows, { product_id: product.id, name: product.name, qty_before: "", delta: "", price_unit: null }]
                          );
                          setSearch("");
                        }}
                      >
                        {product.name}
                      </button>
                    ))}
                  </div>
                ) : null}
                <Label>Комментарий</Label>
                <Input value={comment} maxLength={2000} onChange={(e) => setComment(e.target.value)} />
                {formError ? <CorrectionErrorNotice text={formError} /> : null}
                <Button type="button" disabled={save.isPending} onClick={() => save.mutate()}>
                  {save.isPending ? "Сохранение…" : "Сохранить"}
                </Button>
              </div>
            ) : (
              <p className="text-muted-foreground text-sm">
                Комментарий: {doc.comment?.trim() ? doc.comment : "—"} · Итого{" "}
                {formatNumberGrouped(doc.total_qty_delta, { maxFractionDigits: 3 })} {doc.currency ? "" : ""}
              </p>
            )}
          </div>
        ) : null}

        {pane === "history" && canHistory ? (
          <div className="space-y-3">
            {historyQ.isLoading ? <p className="text-muted-foreground text-sm">Загрузка…</p> : null}
            {historyQ.isError ? <CorrectionErrorNotice text={correctionApiMessage(historyQ.error)} /> : null}
            {(historyQ.data ?? []).length === 0 && !historyQ.isLoading ? (
              <p className="text-muted-foreground text-sm">Изменений пока нет. Первое сохранение останется здесь.</p>
            ) : (
              <CorrectionHistoryList events={historyQ.data ?? []} />
            )}
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
