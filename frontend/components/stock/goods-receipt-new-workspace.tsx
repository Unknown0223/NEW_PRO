"use client";

import { PageHeader } from "@/components/dashboard/page-header";
import { PageShell } from "@/components/dashboard/page-shell";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { GroupedNumberInput } from "@/components/ui/grouped-number-input";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";
import { getUserFacingError, withApiSupportLine } from "@/lib/error-utils";
import { firstValidationUserHint, getZodFlattenFromApiErrorBody } from "@/lib/api-validation-details";
import type { AxiosError } from "axios";
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { formatGroupedDecimal, formatGroupedInteger } from "@/lib/format-numbers";
import { STALE } from "@/lib/query-stale";
import { priceTypeOptionsFromResponse, type PriceTypeOption } from "@/lib/price-type-label";
import { Box, Coins, Package, Search, X } from "lucide-react";
import { usePermissions } from "@/lib/use-permissions";

type CategoryRow = { id: number; name: string; parent_id: number | null; is_active: boolean };

type ProductRow = {
  id: number;
  sku: string;
  name: string;
  category_id: number | null;
  volume_m3: string | null;
  weight_kg: string | null;
  /** Dona (yoki boshqa birlik) soni bitta qadoq/blokda */
  qty_per_block: number | null;
  prices?: { price_type: string; price: string }[];
};

async function fetchAllProductsInCategory(
  tenantSlug: string,
  categoryId: number
): Promise<ProductRow[]> {
  const out: ProductRow[] = [];
  let page = 1;
  const limit = 100;
  for (;;) {
    const { data } = await api.get<{
      data: ProductRow[];
      total: number;
    }>(
      `/api/${tenantSlug}/products?category_id=${categoryId}&limit=${limit}&page=${page}&is_active=true&include_prices=1`
    );
    out.push(...data.data);
    if (data.data.length < limit || out.length >= data.total) break;
    page += 1;
  }
  return out;
}

/** block = qadoqlar/bloklar soni; qty = jami dona (blok × qty_per_block bo‘lsa avto) */
type LineEdit = { qty: string; block: string; price: string };

type Props = { tenantSlug: string };

const panel =
  "rounded-xl border border-border bg-card p-5 text-card-foreground shadow-sm sm:p-6";
const selectClass = cn(
  "flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm shadow-sm outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring"
);
const tableShell = "overflow-x-auto rounded-lg border border-border";

function goodsReceiptSaveErrorMessage(err: unknown): string {
  const ax = err as AxiosError<{ error?: string }>;
  const status = ax.response?.status;
  const code = ax.response?.data?.error;
  if (status === 401) {
    return "Сессия истекла или токен недействителен. Обновите страницу (F5) или войдите заново.";
  }
  if (status === 403 || code === "ForbiddenRole") {
    return "Недостаточно прав: создавать и проводить поступления могут только администратор или оператор.";
  }
  if (code === "ValidationError") {
    const flat = getZodFlattenFromApiErrorBody(ax.response?.data);
    const hint = flat != null ? firstValidationUserHint(flat) : undefined;
    if (hint) return withApiSupportLine(`Проверка данных: ${hint}`, err);
  }
  return getUserFacingError(err, "Не удалось сохранить. Проверьте склад, цены и количества.");
}

export function GoodsReceiptNewWorkspace({ tenantSlug }: Props) {
  const { has } = usePermissions();
  const canConfirmReceipt = has("warehouse.postuplenie.status");
  const canCreateSupplier = has("suppliers.postavshchik.create");
  const router = useRouter();
  const searchParams = useSearchParams();
  const qc = useQueryClient();
  const sourceReceiptIdRaw = searchParams.get("source_receipt_id");
  const sourceReceiptId = Number.parseInt(sourceReceiptIdRaw ?? "", 10);
  const isEditMode = Number.isFinite(sourceReceiptId) && sourceReceiptId > 0;
  const prefetchedOnce = useRef(false);

  const [warehouseId, setWarehouseId] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [comment, setComment] = useState("");
  const [priceType, setPriceType] = useState("");
  const [externalRef, setExternalRef] = useState("");
  const [selectedCats, setSelectedCats] = useState<Set<number>>(new Set());
  /** Faol katalog tabi — jadval faqat shu kategoriya mahsulotlari */
  const [activeCatalogCategoryId, setActiveCatalogCategoryId] = useState<number | null>(null);
  const [selectedProducts, setSelectedProducts] = useState<Set<number>>(new Set());
  const [lines, setLines] = useState<Record<number, LineEdit>>({});
  const [supplierOpen, setSupplierOpen] = useState(false);
  const [newSupplierName, setNewSupplierName] = useState("");
  const [productSearch, setProductSearch] = useState("");
  const [notice, setNotice] = useState<{ kind: "error" | "success"; text: string } | null>(null);

  const categoriesQ = useQuery({
    queryKey: ["product-categories", tenantSlug, "receipt-new"],
    queryFn: async () => {
      const { data } = await api.get<{ data: CategoryRow[] }>(
        `/api/${tenantSlug}/product-categories`
      );
      return data.data.filter((c) => c.is_active);
    },
    enabled: Boolean(tenantSlug),
    staleTime: STALE.reference
  });

  const flatCats = useMemo(() => categoriesQ.data ?? [], [categoriesQ.data]);

  const warehousesQ = useQuery({
    queryKey: ["warehouses", tenantSlug, "receipt-new"],
    queryFn: async () => {
      const { data } = await api.get<{ data: { id: number; name: string }[] }>(
        `/api/${tenantSlug}/warehouses`
      );
      return data.data;
    },
    enabled: Boolean(tenantSlug),
    staleTime: STALE.reference
  });
  useEffect(() => {
    if (!warehouseId.trim()) return;
    const ok = (warehousesQ.data ?? []).some((w) => String(w.id) === warehouseId.trim());
    if (!ok) setWarehouseId("");
  }, [warehouseId, warehousesQ.data]);

  const suppliersQ = useQuery({
    queryKey: ["suppliers", tenantSlug],
    queryFn: async () => {
      const { data } = await api.get<{ data: { id: number; name: string }[] }>(
        `/api/${tenantSlug}/suppliers`
      );
      return data.data;
    },
    enabled: Boolean(tenantSlug),
    staleTime: STALE.reference
  });

  const priceTypesQ = useQuery({
    queryKey: ["price-types", tenantSlug, "receipt"],
    queryFn: async () => {
      const { data } = await api.get<{ data: string[]; options?: PriceTypeOption[] }>(
        `/api/${tenantSlug}/price-types?kind=purchase`
      );
      if (data.data.length > 0) return priceTypeOptionsFromResponse(data);
      const { data: all } = await api.get<{ data: string[]; options?: PriceTypeOption[] }>(
        `/api/${tenantSlug}/price-types`
      );
      return priceTypeOptionsFromResponse(all);
    },
    enabled: Boolean(tenantSlug),
    staleTime: STALE.reference
  });

  type ReceiptDetail = {
    id: number;
    status: string;
    created_at: string;
    comment: string | null;
    price_type: string;
    external_ref: string | null;
    warehouse: { id: number; name: string };
    supplier: { id: number; name: string } | null;
    lines: {
      product_id: number;
      category_id: number | null;
      qty: string;
      unit_price: string;
    }[];
  };

  const sourceReceiptQ = useQuery({
    queryKey: ["goods-receipt-detail", tenantSlug, sourceReceiptId],
    queryFn: async () => {
      const { data } = await api.get<{ data: ReceiptDetail }>(
        `/api/${tenantSlug}/goods-receipts/${sourceReceiptId}`
      );
      return data.data;
    },
    enabled: Boolean(tenantSlug) && isEditMode
  });

  const catIds = useMemo(() => Array.from(selectedCats), [selectedCats]);

  const selectedCatIdsOrdered = useMemo(() => {
    const order = new Map(flatCats.map((c, i) => [c.id, i]));
    return catIds.slice().sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0));
  }, [catIds, flatCats]);

  useEffect(() => {
    if (catIds.length === 0) {
      setActiveCatalogCategoryId(null);
      return;
    }
    setActiveCatalogCategoryId((cur) =>
      cur != null && catIds.includes(cur) ? cur : catIds[0]!
    );
  }, [catIds]);

  const productQueries = useQueries({
    queries: catIds.map((cid) => ({
      queryKey: ["products-receipt-cat", tenantSlug, cid],
      queryFn: () => fetchAllProductsInCategory(tenantSlug, cid),
      enabled: Boolean(tenantSlug) && catIds.length > 0
    }))
  });

  const mergedProducts = useMemo(() => {
    const m = new Map<number, ProductRow>();
    for (let i = 0; i < catIds.length; i++) {
      const cid = catIds[i]!;
      const q = productQueries[i];
      for (const p of q.data ?? []) {
        if (m.has(p.id)) continue;
        m.set(p.id, { ...p, category_id: p.category_id ?? cid });
      }
    }
    return Array.from(m.values()).sort((a, b) => a.name.localeCompare(b.name, "ru"));
  }, [productQueries, catIds]);

  const activeCategoryId = activeCatalogCategoryId ?? selectedCatIdsOrdered[0] ?? null;

  const activeCategoryProducts = useMemo(() => {
    if (activeCategoryId == null) return [];
    return mergedProducts.filter((p) => p.category_id === activeCategoryId);
  }, [mergedProducts, activeCategoryId]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return activeCategoryProducts;
    return activeCategoryProducts.filter(
      (p) => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)
    );
  }, [activeCategoryProducts, productSearch]);

  useEffect(() => {
    setSelectedProducts((prev) => {
      const valid = new Set(filteredProducts.map((p) => p.id));
      const next = new Set<number>();
      let removed = false;
      for (const id of prev) {
        if (valid.has(id)) next.add(id);
        else removed = true;
      }
      // Har safar yangi Set → cheksiz re-render. O‘zgarish bo‘lmasa prev.
      if (!removed && next.size === prev.size) return prev;
      return next;
    });
  }, [filteredProducts]);

  useEffect(() => {
    if (!priceType.trim()) return;
    setLines((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const p of mergedProducts) {
        const pr = p.prices?.find((x: { price_type: string; price: string }) => x.price_type === priceType.trim());
        const existing = next[p.id];
        if (!existing) {
          next[p.id] = { qty: "", block: "", price: pr?.price ?? "" };
          changed = true;
        } else if (!existing.price.trim() && pr) {
          next[p.id] = { ...existing, price: pr.price };
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [mergedProducts, priceType]);

  const createSupplierMut = useMutation({
    mutationFn: async (name: string) => {
      const { data } = await api.post<{ data: { id: number; name: string } }>(
        `/api/${tenantSlug}/suppliers`,
        { name }
      );
      return data.data;
    },
    onSuccess: async (row) => {
      await qc.invalidateQueries({ queryKey: ["suppliers", tenantSlug] });
      setSupplierId(String(row.id));
      setSupplierOpen(false);
      setNewSupplierName("");
    }
  });

  type CreateBody = {
    warehouse_id: number;
    supplier_id?: number | null;
    comment?: string | null;
    price_type: string;
    external_ref?: string | null;
    status: "draft" | "posted";
    lines: { product_id: number; qty: number; unit_price?: number | null; defect_qty?: number | null }[];
  };

  const createMut = useMutation({
    mutationFn: async (body: CreateBody) => {
      const { data } = await api.post<{ data: { id: number; number: string } }>(
        `/api/${tenantSlug}/goods-receipts`,
        body
      );
      return data.data;
    },
    onMutate: () => {
      setNotice(null);
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["goods-receipts", tenantSlug] });
      await qc.invalidateQueries({ queryKey: ["stock", tenantSlug] });
      router.push("/stock/receipts");
    },
    onError: (err) => {
      setNotice({ kind: "error", text: goodsReceiptSaveErrorMessage(err) });
    }
  });

  const updateMut = useMutation({
    mutationFn: async (body: CreateBody) => {
      const { data } = await api.put<{ data: { id: number; number: string } }>(
        `/api/${tenantSlug}/goods-receipts/${sourceReceiptId}`,
        body
      );
      return data.data;
    },
    onMutate: () => {
      setNotice(null);
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["goods-receipts", tenantSlug] });
      await qc.invalidateQueries({ queryKey: ["goods-receipt-detail", tenantSlug, sourceReceiptId] });
      await qc.invalidateQueries({ queryKey: ["stock", tenantSlug] });
      router.push("/stock/receipts");
    },
    onError: (err) => {
      setNotice({ kind: "error", text: goodsReceiptSaveErrorMessage(err) });
    }
  });

  useEffect(() => {
    if (!isEditMode) return;
    if (!sourceReceiptQ.data) return;
    if (prefetchedOnce.current) return;

    const detail = sourceReceiptQ.data;
    setWarehouseId(String(detail.warehouse.id));
    setSupplierId(detail.supplier?.id != null ? String(detail.supplier.id) : "");
    setComment(detail.comment ?? "");
    setPriceType(detail.price_type ?? "");
    setExternalRef(detail.external_ref ?? "");

    const nextProducts = new Set<number>();
    const nextCats = new Set<number>();
    const nextLines: Record<number, LineEdit> = {};
    for (const line of detail.lines) {
      nextProducts.add(line.product_id);
      if (line.category_id != null) nextCats.add(line.category_id);
      nextLines[line.product_id] = {
        qty: line.qty ?? "",
        block: "",
        price: line.unit_price ?? ""
      };
    }
    setSelectedProducts(nextProducts);
    setSelectedCats(nextCats);
    setLines(nextLines);
    const firstCat = Array.from(nextCats)[0];
    if (firstCat != null) setActiveCatalogCategoryId(firstCat);
    prefetchedOnce.current = true;
  }, [isEditMode, sourceReceiptQ.data]);

  const toggleCat = useCallback((id: number) => {
    setSelectedCats((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }, []);

  const selectAllCats = useCallback(() => {
    if (selectedCats.size === flatCats.length) setSelectedCats(new Set());
    else setSelectedCats(new Set(flatCats.map((c) => c.id)));
  }, [flatCats, selectedCats.size]);

  const updateLine = useCallback((productId: number, patch: Partial<LineEdit>) => {
    setLines((prev) => {
      const nextLine = { ...(prev[productId] ?? { qty: "", block: "", price: "" }), ...patch };
      const out = { ...prev, [productId]: nextLine };
      return out;
    });
    if (patch.qty != null) {
      const q = Number.parseFloat(String(patch.qty).replace(",", "."));
      if (Number.isFinite(q) && q > 0) {
        setSelectedProducts((prev) => {
          if (prev.has(productId)) return prev;
          const next = new Set(prev);
          next.add(productId);
          return next;
        });
      }
    }
  }, []);

  /** Blok soni o‘zgarganda: kartotekada «шт/блок» bo‘lsa, кол-во = blok × qty_per_block */
  const setBlockForProduct = useCallback((productId: number, blockStr: string, p: ProductRow) => {
    setLines((prev) => {
      const cur = prev[productId] ?? { qty: "", block: "", price: "" };
      const next: LineEdit = { ...cur, block: blockStr };
      const blocks = Number.parseFloat(blockStr.replace(",", "."));
      const qpb = p.qty_per_block;
      if (qpb != null && qpb > 0 && Number.isFinite(blocks) && blocks > 0) {
        const total = blocks * qpb;
        next.qty =
          Number.isInteger(total) && Number.isInteger(blocks) && Number.isInteger(qpb)
            ? String(total)
            : String(Math.round(total * 1000) / 1000);
      }
      const out = { ...prev, [productId]: next };
      const q = Number.parseFloat(String(next.qty).replace(",", "."));
      if (Number.isFinite(q) && q > 0) {
        setSelectedProducts((prevSel) => {
          if (prevSel.has(productId)) return prevSel;
          const n = new Set(prevSel);
          n.add(productId);
          return n;
        });
      }
      return out;
    });
  }, []);

  const buildPayloadLines = useCallback(() => {
    const payloadLines: {
      product_id: number;
      qty: number;
      unit_price?: number | null;
      defect_qty?: number | null;
    }[] = [];
    for (const p of mergedProducts) {
      const ln = lines[p.id];
      if (!ln) continue;
      const qty = Number.parseFloat(ln.qty.replace(",", "."));
      if (!Number.isFinite(qty) || qty <= 0) continue;
      const unitPriceRaw = ln.price.trim().replace(",", ".");
      const unitPrice =
        unitPriceRaw === "" ? null : Number.parseFloat(unitPriceRaw);
      payloadLines.push({
        product_id: p.id,
        qty,
        unit_price: unitPrice != null && Number.isFinite(unitPrice) ? unitPrice : null,
        defect_qty: null
      });
    }
    return payloadLines;
  }, [mergedProducts, lines]);

  const grandTotals = useMemo(() => {
    let totalQty = 0;
    let totalVol = 0;
    let totalSum = 0;
    for (const p of mergedProducts) {
      const ln = lines[p.id] ?? { qty: "", block: "", price: "" };
      const qtyN = Number.parseFloat(ln.qty.replace(",", "."));
      const priceN = Number.parseFloat(ln.price.replace(",", "."));
      const volU = p.volume_m3 != null ? Number.parseFloat(p.volume_m3) : NaN;
      if (Number.isFinite(qtyN) && qtyN > 0) {
        totalQty += qtyN;
        if (Number.isFinite(priceN)) totalSum += qtyN * priceN;
        if (Number.isFinite(volU)) totalVol += qtyN * volU;
      }
    }
    return { totalQty, totalVol, totalSum };
  }, [mergedProducts, lines]);

  const filteredTotals = useMemo(() => {
    let totalQty = 0;
    let totalVol = 0;
    let totalSum = 0;
    for (const p of filteredProducts) {
      const ln = lines[p.id] ?? { qty: "", block: "", price: "" };
      const qtyN = Number.parseFloat(ln.qty.replace(",", "."));
      const priceN = Number.parseFloat(ln.price.replace(",", "."));
      const volU = p.volume_m3 != null ? Number.parseFloat(p.volume_m3) : NaN;
      if (Number.isFinite(qtyN) && qtyN > 0) {
        totalQty += qtyN;
        if (Number.isFinite(priceN)) totalSum += qtyN * priceN;
        if (Number.isFinite(volU)) totalVol += qtyN * volU;
      }
    }
    return { totalQty, totalVol, totalSum };
  }, [filteredProducts, lines]);

  const submit = useCallback(
    (status: "draft" | "posted") => {
      const wid = Number.parseInt(warehouseId, 10);
      if (!Number.isFinite(wid) || wid <= 0) {
        setNotice({ kind: "error", text: "Выберите склад." });
        return;
      }
      if (!priceType.trim()) {
        setNotice({ kind: "error", text: "Выберите тип цены." });
        return;
      }
      if (catIds.length === 0) {
        setNotice({ kind: "error", text: "Отметьте хотя бы одну категорию." });
        return;
      }
      const payloadLines = buildPayloadLines();
      if (!payloadLines.length) {
        setNotice({ kind: "error", text: "Укажите количество хотя бы у одного товара." });
        return;
      }
      const body: CreateBody = {
        warehouse_id: wid,
        supplier_id: supplierId ? Number.parseInt(supplierId, 10) : null,
        comment: comment.trim() || null,
        price_type: priceType.trim(),
        external_ref: externalRef.trim() || null,
        status,
        lines: payloadLines
      };
      if (isEditMode) updateMut.mutate(body);
      else createMut.mutate(body);
    },
    [
      warehouseId,
      supplierId,
      comment,
      priceType,
      externalRef,
      catIds.length,
      buildPayloadLines,
      createMut,
      isEditMode,
      updateMut
    ]
  );

  const productsLoading = productQueries.some((q) => q.isLoading);
  const allVisibleSelected =
    filteredProducts.length > 0 && filteredProducts.every((p) => selectedProducts.has(p.id));

  return (
    <PageShell>
      <PageHeader
        title={isEditMode ? "Изменить поступление" : "Добавить поступление"}
        description="Тип цены и склад; дата прихода ставится автоматически при сохранении. В колонке «Блок» — число упаковок; «Кол-во» считается из карточки товара (шт/блок), если задано."
      />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Link href="/stock/receipts" className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
          ← К списку
        </Link>
      </div>

      {notice ? (
        <div
          className={cn(
            "mb-3 flex items-start justify-between gap-3 rounded-md border px-3 py-2 text-sm",
            notice.kind === "error"
              ? "border-destructive/40 bg-destructive/10 text-destructive"
              : "border-[color-mix(in_srgb,var(--salec-color-status-success)_40%,transparent)] bg-[var(--salec-color-status-success)]/10 text-[var(--salec-color-status-success)] dark:text-[var(--salec-color-action-primary)]"
          )}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            className="rounded p-0.5 opacity-80 hover:opacity-100"
            onClick={() => setNotice(null)}
            aria-label="Закрыть уведомление"
          >
            <X className="size-4" />
          </button>
        </div>
      ) : null}

      <div className="space-y-6">
        <section className={panel}>
          <h2 className="mb-5 text-lg font-semibold tracking-tight sm:text-xl">Реквизиты и категории</h2>
          <p className="mb-4 text-xs text-muted-foreground">
            Дата создания:{" "}
            {sourceReceiptQ.data?.created_at
              ? new Date(sourceReceiptQ.data.created_at).toLocaleString("ru-RU")
              : new Date().toLocaleString("ru-RU")}
          </p>
          <div className="grid gap-8 lg:grid-cols-[minmax(0,380px)_1fr] lg:gap-10">
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Label>Поставщик</Label>
                  {canCreateSupplier ? (
                    <Button type="button" variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setSupplierOpen(true)}>
                      + Новый
                    </Button>
                  ) : null}
                </div>
                <select
                  className={selectClass}
                  value={supplierId}
                  onChange={(e) => setSupplierId(e.target.value)}
                >
                  <option value="">—</option>
                  {(suppliersQ.data ?? []).map((s) => (
                    <option key={s.id} value={String(s.id)}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label>Склад *</Label>
                <select
                  className={selectClass}
                  value={warehouseId}
                  onChange={(e) => setWarehouseId(e.target.value)}
                >
                  <option value="">— выберите —</option>
                  {(warehousesQ.data ?? []).map((w) => (
                    <option key={w.id} value={String(w.id)}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label>Комментарий</Label>
                <textarea
                  className="border-input bg-background min-h-[88px] w-full rounded-md border px-3 py-2 text-sm shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  rows={3}
                />
              </div>
              <div className="space-y-2">
                <Label>Тип цены *</Label>
                <select
                  className={selectClass}
                  value={priceType}
                  onChange={(e) => setPriceType(e.target.value)}
                >
                  <option value="">— выберите —</option>
                  {(priceTypesQ.data ?? []).map((pt) => (
                    <option key={pt.id} value={pt.id}>
                      {pt.label}
                    </option>
                  ))}
                </select>
                <p className="text-muted-foreground text-xs">Дата прихода проставляется автоматически в момент сохранения.</p>
              </div>
              <div className="space-y-2">
                <Label>Номер прихода 1С</Label>
                <Input className="h-10" value={externalRef} onChange={(e) => setExternalRef(e.target.value)} maxLength={128} />
              </div>
            </div>

            <div className="flex min-h-0 flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label className="text-base">Категории товаров *</Label>
                <label className="text-muted-foreground flex cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="border-input rounded"
                    checked={flatCats.length > 0 && selectedCats.size === flatCats.length}
                    onChange={() => selectAllCats()}
                  />
                  Выбрать все
                </label>
              </div>
              <div className="bg-muted/30 max-h-[min(280px,40vh)] overflow-y-auto rounded-lg border border-border p-3 sm:max-h-[320px]">
                {categoriesQ.isLoading ? (
                  <p className="text-muted-foreground text-sm">Загрузка категорий…</p>
                ) : flatCats.length === 0 ? (
                  <p className="text-muted-foreground text-sm">Нет категорий — создайте в настройках каталога.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {flatCats.map((c) => (
                      <label
                        key={c.id}
                        className={cn(
                          "inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors",
                          selectedCats.has(c.id)
                            ? "border-primary/40 bg-primary/10 text-foreground"
                            : "border-border bg-background text-muted-foreground hover:bg-muted/50"
                        )}
                      >
                        <input
                          type="checkbox"
                          className="sr-only"
                          checked={selectedCats.has(c.id)}
                          onChange={() => toggleCat(c.id)}
                        />
                        <span
                          className={cn(
                            "size-2 shrink-0 rounded-full",
                            selectedCats.has(c.id) ? "bg-primary" : "bg-muted-foreground/40"
                          )}
                        />
                        <span className="leading-tight">{c.name}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        <section className={panel}>
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-base font-semibold">Товары</h2>
            <div className="relative max-w-md flex-1">
              <Search className="text-muted-foreground pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2" />
              <Input
                className="h-10 pl-9"
                placeholder="Поиск по названию или SKU…"
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
              />
            </div>
          </div>

          {selectedCatIdsOrdered.length > 0 ? (
            <div className="mb-3 rounded-lg border border-border bg-muted/20 px-2 pt-2">
              <p className="mb-1 px-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                Выбранные категории
              </p>
              <div
                role="tablist"
                aria-label="Категории товаров"
                className="flex flex-wrap gap-x-0.5 overflow-x-auto border-b border-border/80"
              >
                {selectedCatIdsOrdered.map((cid) => {
                  const row = flatCats.find((c) => c.id === cid);
                  const label = row?.name ?? `#${cid}`;
                  const active = activeCategoryId === cid;
                  return (
                    <button
                      key={cid}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      className={cn(
                        "relative -mb-px min-h-[2.75rem] shrink-0 rounded-t-md border-b-2 px-3 py-2 text-left text-sm font-medium transition-colors",
                        active
                          ? "border-primary bg-card text-foreground"
                          : "border-transparent text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                      )}
                      onClick={() => setActiveCatalogCategoryId(cid)}
                    >
                      <span className="block min-w-0 leading-snug">{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div className={tableShell}>
            <table className="w-full min-w-[760px] text-sm">
              <thead className="app-table-thead">
                <tr>
                  <th className="px-3 py-3 text-center">
                    <input
                      type="checkbox"
                      className="rounded border-input"
                      checked={allVisibleSelected}
                      onChange={(e) => {
                        setSelectedProducts((prev) => {
                          const next = new Set(prev);
                          if (e.target.checked) {
                            for (const p of filteredProducts) next.add(p.id);
                          } else {
                            for (const p of filteredProducts) next.delete(p.id);
                          }
                          return next;
                        });
                      }}
                    />
                  </th>
                  <th
                    scope="col"
                    className="text-muted-foreground px-3 py-3 text-left text-xs font-medium uppercase tracking-wide"
                  >
                    Товар
                  </th>
                  <th
                    scope="col"
                    className="text-muted-foreground px-3 py-3 text-right text-xs font-medium uppercase tracking-wide"
                  >
                    Цена
                  </th>
                  <th
                    scope="col"
                    className="text-muted-foreground px-3 py-3 text-right text-xs font-medium uppercase tracking-wide"
                    title="Число упаковок (блоков). Если в карточке товара задано «кол-во в блоке», кол-во пересчитается автоматически."
                  >
                    Блок
                  </th>
                  <th
                    scope="col"
                    className="text-muted-foreground px-3 py-3 text-right text-xs font-medium uppercase tracking-wide"
                  >
                    Кол-во
                  </th>
                  <th
                    scope="col"
                    className="text-muted-foreground px-3 py-3 text-right text-xs font-medium uppercase tracking-wide"
                  >
                    Объём
                  </th>
                  <th
                    scope="col"
                    className="text-muted-foreground px-3 py-3 text-right text-xs font-medium uppercase tracking-wide"
                  >
                    Общая сумма
                  </th>
                </tr>
              </thead>
              <tbody>
                {catIds.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-muted-foreground px-3 py-10 text-center">
                      Отметьте категории — список товаров появится здесь.
                    </td>
                  </tr>
                ) : productsLoading ? (
                  <tr>
                    <td colSpan={7} className="text-muted-foreground px-3 py-10 text-center">
                      Загрузка товаров…
                    </td>
                  </tr>
                ) : activeCategoryProducts.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-muted-foreground px-3 py-10 text-center">
                      В выбранной категории нет активных товаров.
                    </td>
                  </tr>
                ) : filteredProducts.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-muted-foreground px-3 py-10 text-center">
                      Ничего не найдено по запросу.
                    </td>
                  </tr>
                ) : (
                  filteredProducts.map((p) => {
                    const ln = lines[p.id] ?? { qty: "", block: "", price: "" };
                    const qtyN = Number.parseFloat(ln.qty.replace(",", "."));
                    const priceN = Number.parseFloat(ln.price.replace(",", "."));
                    const volU = p.volume_m3 != null ? Number.parseFloat(p.volume_m3) : NaN;
                    const lineVol =
                      Number.isFinite(qtyN) && Number.isFinite(volU) ? qtyN * volU : null;
                    const sum =
                      Number.isFinite(qtyN) && Number.isFinite(priceN) ? qtyN * priceN : null;
                    return (
                      <tr key={p.id} className="hover:bg-muted/40 border-b">
                        <td className="px-3 py-2 text-center">
                          <input
                            type="checkbox"
                            className="rounded border-input"
                            checked={selectedProducts.has(p.id)}
                            onChange={(e) =>
                              setSelectedProducts((prev) => {
                                const next = new Set(prev);
                                if (e.target.checked) next.add(p.id);
                                else next.delete(p.id);
                                return next;
                              })
                            }
                          />
                        </td>
                        <td className="max-w-[280px] px-3 py-2">
                          <div className="leading-tight font-medium">{p.name}</div>
                          <div className="text-muted-foreground flex flex-wrap items-center gap-x-2 font-mono text-xs">
                            <span>{p.sku}</span>
                            {p.qty_per_block != null && p.qty_per_block > 0 ? (
                              <span>• {p.qty_per_block} шт/блок</span>
                            ) : null}
                          </div>
                        </td>
                        <td className="px-3 py-2 text-right">
                          <GroupedNumberInput
                            className="ml-auto h-8 w-24 text-right tabular-nums"
                            maxFractionDigits={2}
                            value={ln.price}
                            onValueChange={(v) => updateLine(p.id, { price: v })}
                            placeholder="авто"
                          />
                        </td>
                        <td className="px-3 py-2 text-right">
                          <GroupedNumberInput
                            className="ml-auto h-8 w-20 text-right tabular-nums"
                            maxFractionDigits={3}
                            value={ln.block}
                            placeholder={p.qty_per_block != null && p.qty_per_block > 0 ? "упак." : "—"}
                            onValueChange={(v) => setBlockForProduct(p.id, v, p)}
                          />
                        </td>
                        <td className="px-3 py-2 text-right">
                          <GroupedNumberInput
                            className="ml-auto h-8 w-20 text-right tabular-nums"
                            maxFractionDigits={3}
                            value={ln.qty}
                            onValueChange={(v) => updateLine(p.id, { qty: v })}
                          />
                        </td>
                        <td className="text-muted-foreground px-3 py-2 text-right text-xs tabular-nums">
                          {lineVol != null && Number.isFinite(lineVol)
                            ? `${formatGroupedDecimal(lineVol, 4)} м³`
                            : "—"}
                        </td>
                        <td className="px-3 py-2 text-right font-medium tabular-nums">
                          {sum != null && Number.isFinite(sum) ? formatGroupedDecimal(sum, 2) : "0"}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              {catIds.length > 0 &&
              !productsLoading &&
              activeCategoryProducts.length > 0 &&
              filteredProducts.length > 0 ? (
                <tfoot>
                  <tr className="bg-muted/40 border-t font-medium">
                    <td className="px-3 py-3" />
                    <td className="px-3 py-3">Итого</td>
                    <td className="px-3 py-3" />
                    <td className="px-3 py-3" />
                    <td className="px-3 py-3 text-right tabular-nums">
                      {filteredTotals.totalQty > 0
                        ? formatGroupedDecimal(filteredTotals.totalQty, 0)
                        : "—"}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums text-sm">
                      {filteredTotals.totalVol > 0
                        ? `${formatGroupedDecimal(filteredTotals.totalVol, 4)} м³`
                        : "—"}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">
                      {filteredTotals.totalSum > 0 ? formatGroupedDecimal(filteredTotals.totalSum, 2) : "0"}
                    </td>
                  </tr>
                </tfoot>
              ) : null}
            </table>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <div className="bg-muted/20 flex items-center gap-3 rounded-xl border border-border px-4 py-4">
              <div className="flex size-11 items-center justify-center rounded-lg bg-[var(--salec-color-status-success)]/15 text-[var(--salec-color-action-primary)] dark:text-[var(--salec-color-action-primary)]">
                <Box className="size-5" />
              </div>
              <div>
                <p className="text-muted-foreground text-xs">Общий объём</p>
                <p className="text-lg font-semibold tabular-nums">
                  {grandTotals.totalVol > 0
                    ? `${formatGroupedDecimal(grandTotals.totalVol, 4)} м³`
                    : "0 м³"}
                </p>
              </div>
            </div>
            <div className="bg-muted/20 flex items-center gap-3 rounded-xl border border-border px-4 py-4">
              <div className="flex size-11 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400">
                <Package className="size-5" />
              </div>
              <div>
                <p className="text-muted-foreground text-xs">Общее количество</p>
                <p className="text-lg font-semibold tabular-nums">
                  {grandTotals.totalQty > 0
                    ? `${formatGroupedInteger(Math.round(grandTotals.totalQty))} шт`
                    : "0 шт"}
                </p>
              </div>
            </div>
            <div className="bg-muted/20 flex items-center gap-3 rounded-xl border border-border px-4 py-4">
              <div className="flex size-11 items-center justify-center rounded-lg bg-sky-500/15 text-sky-600 dark:text-sky-400">
                <Coins className="size-5" />
              </div>
              <div>
                <p className="text-muted-foreground text-xs">Общая сумма</p>
                <p className="text-lg font-semibold tabular-nums">
                  {grandTotals.totalSum > 0 ? formatGroupedDecimal(grandTotals.totalSum, 2) : "0"}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t pt-6">
            <Link href="/stock/receipts" className={cn(buttonVariants({ variant: "outline" }))}>
              Отмена
            </Link>
            <Button
              type="button"
              variant="outline"
              disabled={createMut.isPending || updateMut.isPending}
              onClick={() => submit("draft")}
            >
              {createMut.isPending || updateMut.isPending
                ? "…"
                : isEditMode
                  ? "Сохранить"
                  : "Создать"}
            </Button>
            {canConfirmReceipt ? (
            <Button
              type="button"
              disabled={createMut.isPending || updateMut.isPending}
              onClick={() => submit("posted")}
            >
              {createMut.isPending || updateMut.isPending
                ? "Сохранение…"
                : isEditMode
                  ? "Сохранить и отправить"
                  : "Создать и отправить"}
            </Button>
            ) : null}
          </div>
        </section>
      </div>

      <Dialog open={supplierOpen} onOpenChange={setSupplierOpen}>
        <DialogContent className="sm:max-w-md" showCloseButton>
          <DialogHeader>
            <DialogTitle>Новый поставщик</DialogTitle>
          </DialogHeader>
          <Input
            placeholder="Название"
            value={newSupplierName}
            onChange={(e) => setNewSupplierName(e.target.value)}
          />
          <DialogFooter className="gap-2 sm:justify-end">
            <Button type="button" variant="outline" onClick={() => setSupplierOpen(false)}>
              Отмена
            </Button>
            <Button
              type="button"
              disabled={!newSupplierName.trim() || createSupplierMut.isPending}
              onClick={() => createSupplierMut.mutate(newSupplierName.trim())}
            >
              Создать
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageShell>
  );
}
