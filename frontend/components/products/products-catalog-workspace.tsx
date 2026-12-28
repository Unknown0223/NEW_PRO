"use client";

import { SoftVoidConfirmDialog } from "@/components/shared/soft-void-confirm-dialog";
import { Button } from "@/components/ui/button";
import { useAppConfirm } from "@/components/ui/app-confirm-dialog";
import { buttonVariants } from "@/components/ui/button-variants";
import { Card, CardContent } from "@/components/ui/card";
import { ExcelDropTarget } from "@/components/ui/excel-file-drop-zone";
import { Input } from "@/components/ui/input";
import { pickFirstExcelFile } from "@/lib/excel-file-pick";
import { PageHeader } from "@/components/dashboard/page-header";
import { SettingsWorkspace } from "@/components/settings/settings-workspace";
import type { ProductRow } from "@/lib/product-types";
import { api } from "@/lib/api";
import { useAuthStore, useAuthStoreHydrated, useEffectiveRole } from "@/lib/auth-store";
import { isAdminOrOperatorLikeRole } from "@/lib/distribution-roles";
import { getUserFacingError } from "@/lib/error-utils";
import { isSoftVoidUiEnabled } from "@/lib/feature-flags";
import { cn } from "@/lib/utils";
import { usePermissions } from "@/lib/use-permissions";
import { downloadXlsxSheet } from "@/lib/download-xlsx";
import { QueryErrorState } from "@/components/common/query-error-state";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { TableColumnSettingsDialog } from "@/components/data-table/table-column-settings-dialog";
import { TableRowActionGroup } from "@/components/data-table/table-row-actions";
import { useUserTablePrefs } from "@/hooks/use-user-table-prefs";
import {
  PRODUCT_ITEMS_COLUMNS,
  PRODUCT_ITEMS_COLUMN_IDS,
  PRODUCT_ITEMS_TABLE_ID,
  productItemsExportCell
} from "@/lib/products-catalog-columns";
import { formatGroupedInteger, formatNumberGrouped } from "@/lib/format-numbers";
import { STALE } from "@/lib/query-stale";
import { Ban, ListOrdered, Pencil, RefreshCw, RotateCcw } from "lucide-react";
import type { ReactNode } from "react";
import { CatalogInterchangeableTab } from "./catalog-interchangeable-tab";
import { CatalogSimpleTab } from "./catalog-simple-tab";
import { ProductQuickAddDialog } from "./product-quick-add-dialog";
import { ProductForm } from "./product-form";
import {
  ProductsItemsBulkToolbar
} from "./products-items-bulk-toolbar";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";

const TABS = [
  { id: "items", label: "Товар" },
  { id: "equipment-items", label: "Оборудование товары" },
  { id: "product-groups", label: "Группа товаров" },
  { id: "interchangeable", label: "Группа взаимозаменяемых" },
  { id: "brands", label: "Бренд" },
  { id: "manufacturers", label: "Производитель" },
  { id: "segments", label: "Сегменты" }
] as const;

type TabId = (typeof TABS)[number]["id"];

function isTabId(v: string | null): v is TabId {
  return TABS.some((t) => t.id === v);
}

function retailPriceLabel(row: ProductRow): string {
  const p = row.prices?.find((x) => x.price_type === "retail");
  return p != null ? p.price : "—";
}

type ItemsProps = {
  tenantSlug: string | null;
  isAdmin: boolean;
  statusTab: "active" | "inactive";
  search: string;
};

function EquipmentItemsTab({
  tenantSlug,
  statusTab,
  search
}: {
  tenantSlug: string | null;
  statusTab: "active" | "inactive";
  search: string;
}) {
  const qc = useQueryClient();
  const canExport = usePermissions().has("settings.tovar.copy");
  const [savingId, setSavingId] = useState<number | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [pickerSearch, setPickerSearch] = useState("");
  const [pickedIds, setPickedIds] = useState<Set<number>>(new Set());
  const [editOpen, setEditOpen] = useState(false);
  const [editRow, setEditRow] = useState<ProductRow | null>(null);
  const [editName, setEditName] = useState("");
  const [editSku, setEditSku] = useState("");
  const [editActive, setEditActive] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);

  const isActiveFilter = statusTab === "active" ? "true" : "false";

  const listQ = useQuery({
    queryKey: ["products", tenantSlug, "equipment-mark-tab", statusTab, search],
    enabled: Boolean(tenantSlug),
    staleTime: STALE.list,
    queryFn: async () => {
      const params = new URLSearchParams({
        page: "1",
        limit: "1000",
        is_active: isActiveFilter,
        is_equipment: "true"
      });
      if (search.trim()) params.set("search", search.trim());
      const { data } = await api.get<{ data: ProductRow[] }>(`/api/${tenantSlug}/products?${params}`);
      return data.data ?? [];
    }
  });

  const pickQ = useQuery({
    queryKey: ["products", tenantSlug, "equipment-picker", statusTab, pickerSearch],
    enabled: Boolean(tenantSlug) && addOpen,
    staleTime: STALE.list,
    queryFn: async () => {
      const params = new URLSearchParams({
        page: "1",
        limit: "1000"
      });
      if (pickerSearch.trim()) params.set("search", pickerSearch.trim());
      const { data } = await api.get<{ data: ProductRow[] }>(`/api/${tenantSlug}/products?${params}`);
      return (data.data ?? []).filter((r) => r.is_equipment !== true);
    }
  });

  async function toggleActive(row: ProductRow, next: boolean) {
    if (!tenantSlug) return;
    try {
      setSavingId(row.id);
      await api.put(`/api/${tenantSlug}/products/${row.id}`, { is_active: next });
      await qc.invalidateQueries({ queryKey: ["products", tenantSlug] });
      setMsg(null);
    } finally {
      setSavingId(null);
    }
  }

  const rows = listQ.data ?? [];
  const pickRows = pickQ.data ?? [];
  const selectedPickCount = pickedIds.size;

  function exportEquipmentItemsExcel() {
    const headers = ["Товар", "SKU", "Категория", "Статус"];
    const dataRows = rows.map((r) => [
      r.name ?? "",
      r.sku ?? "",
      r.category?.name ?? "",
      r.is_active ? "Активный" : "Не активный"
    ]);
    downloadXlsxSheet(
      `equipment_products_${new Date().toISOString().slice(0, 10)}.xlsx`,
      "Оборудование товары",
      headers,
      dataRows
    );
  }

  function openEdit(r: ProductRow) {
    setEditRow(r);
    setEditName(r.name);
    setEditSku(r.sku);
    setEditActive(r.is_active);
    setEditOpen(true);
    setMsg(null);
  }

  async function saveEdit() {
    if (!tenantSlug || !editRow) return;
    const name = editName.trim();
    const sku = editSku.trim();
    if (!name || !sku) {
      setMsg("Название и SKU обязательны.");
      return;
    }
    try {
      setSavingId(editRow.id);
      await api.put(`/api/${tenantSlug}/products/${editRow.id}`, {
        name,
        sku,
        is_active: editActive
      });
      setEditOpen(false);
      setEditRow(null);
      await qc.invalidateQueries({ queryKey: ["products", tenantSlug] });
      // Nom o'zgargani uchun — uni nom bo'yicha ko'rsatadigan keshlar ham yangilansin.
      await qc.invalidateQueries({ queryKey: ["catalog-interchangeable", tenantSlug] });
      await qc.invalidateQueries({ queryKey: ["products-pick", tenantSlug] });
      await qc.invalidateQueries({ queryKey: ["interchangeable-live-names", tenantSlug] });
      setMsg(null);
    } finally {
      setSavingId(null);
    }
  }

  async function addPickedEquipment() {
    if (!tenantSlug) return;
    const ids = Array.from(pickedIds).filter((x) => Number.isFinite(x) && x > 0);
    if (ids.length === 0) {
      setMsg("Выберите хотя бы один товар.");
      return;
    }
    try {
      setSavingId(-1);
      await api.post(`/api/${tenantSlug}/products/bulk-equipment`, {
        product_ids: ids,
        is_equipment: true
      });
      setAddOpen(false);
      setPickedIds(new Set());
      setPickerSearch("");
      await qc.invalidateQueries({ queryKey: ["products", tenantSlug] });
      setMsg(null);
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="space-y-3">
      <div className="rounded-md border border-border/70 bg-muted/20 px-3 py-2 text-xs text-muted-foreground">
        В этой таблице отображаются только товары, отмеченные как «Оборудование». Через «Добавить» можно выбрать
        активные и неактивные товары; через «Редактировать» меняются название/SKU и активность.
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Статус: <span className="font-medium">{statusTab === "active" ? "Активный" : "Не активный"}</span> •
          Показано: {formatGroupedInteger(rows.length)}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            className={cn(!canExport && "hidden")}
            onClick={exportEquipmentItemsExcel}
            disabled={rows.length === 0}
          >
            Excel
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => {
              setPickedIds(new Set());
              setPickerSearch("");
              setAddOpen(true);
            }}
          >
            Добавить
          </Button>
        </div>
      </div>
      <div className="-mx-3 overflow-x-auto border-t border-border/80 sm:-mx-4">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="app-table-thead text-left">
            <tr>
              <th className="px-3 py-2 font-medium">Товар</th>
              <th className="px-3 py-2 font-medium">SKU</th>
              <th className="px-3 py-2 font-medium">Категория</th>
              <th className="px-3 py-2 font-medium">Статус</th>
              <th className="px-3 py-2 text-right font-medium"> </th>
            </tr>
          </thead>
          <tbody>
            {listQ.isLoading ? (
              <tr>
                <td colSpan={5} className="px-3 py-8 text-center text-muted-foreground">
                  Загрузка…
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-3 py-8 text-center text-muted-foreground">
                  Пусто
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id} className="border-t">
                  <td className="px-3 py-2">{r.name}</td>
                  <td className="px-3 py-2 font-mono text-xs text-muted-foreground">{r.sku}</td>
                  <td className="px-3 py-2 text-xs text-muted-foreground">{r.category?.name ?? "—"}</td>
                  <td className="px-3 py-2 text-xs">{r.is_active ? "Активный" : "Не активный"}</td>
                  <td className="px-3 py-2">
                    <TableRowActionGroup className="justify-end" ariaLabel="Товар-оборудование">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        className="text-muted-foreground hover:text-foreground"
                        title="Редактировать"
                        aria-label="Редактировать"
                        onClick={() => openEdit(r)}
                      >
                        <Pencil className="size-3.5" aria-hidden />
                      </Button>
                      {r.is_active ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-7 px-2 text-xs"
                          disabled={savingId === r.id}
                          onClick={() => void toggleActive(r, false)}
                        >
                          Деактивировать
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-7 px-2 text-xs"
                          disabled={savingId === r.id}
                          onClick={() => void toggleActive(r, true)}
                        >
                          Восстановить
                        </Button>
                      )}
                    </TableRowActionGroup>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {msg ? <p className="text-sm text-destructive">{msg}</p> : null}

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-[700px]" showCloseButton>
          <DialogHeader>
            <DialogTitle>Добавить в товары-оборудование</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="rounded-md border border-border/70 bg-muted/20 px-3 py-2 text-xs text-muted-foreground">
              Можно выбрать сразу несколько товаров. Выбрано:{" "}
              <span className="font-semibold text-foreground">{formatGroupedInteger(selectedPickCount)}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Input
                className="h-9 min-w-[220px] flex-1"
                value={pickerSearch}
                onChange={(e) => setPickerSearch(e.target.value)}
                placeholder="Поиск товара (название/SKU)"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9"
                onClick={() => setPickedIds(new Set(pickRows.map((r) => r.id)))}
                disabled={pickRows.length === 0}
              >
                Выбрать все
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9"
                onClick={() => setPickedIds(new Set())}
                disabled={selectedPickCount === 0}
              >
                Снять выбор
              </Button>
            </div>
            <div className="max-h-[360px] overflow-auto rounded-md border border-border/80 bg-background">
              {pickQ.isLoading ? (
                <div className="px-3 py-6 text-center text-sm text-muted-foreground">Загрузка…</div>
              ) : pickRows.length === 0 ? (
                <div className="px-3 py-6 text-center text-sm text-muted-foreground">По запросу товары не найдены.</div>
              ) : (
                <div className="divide-y">
                  {pickRows.map((r) => {
                    const checked = pickedIds.has(r.id);
                    return (
                      <label
                        key={r.id}
                        className="flex cursor-pointer items-start gap-3 px-3 py-2 hover:bg-muted/40"
                      >
                        <input
                          type="checkbox"
                          className="mt-1 h-4 w-4"
                          checked={checked}
                          onChange={(e) => {
                            setPickedIds((prev) => {
                              const next = new Set(prev);
                              if (e.target.checked) next.add(r.id);
                              else next.delete(r.id);
                              return next;
                            });
                          }}
                        />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground">{r.name}</p>
                          <p className="text-xs text-muted-foreground">
                            SKU: <span className="font-mono">{r.sku}</span>
                            {r.category?.name ? ` • ${r.category.name}` : ""}
                            {` • ${r.is_active ? "Активный" : "Не активный"}`}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setAddOpen(false)}>
                Отмена
              </Button>
              <Button
                disabled={savingId != null || selectedPickCount === 0}
                onClick={() => void addPickedEquipment()}
              >
                Добавить ({formatGroupedInteger(selectedPickCount)})
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="sm:max-w-[520px]" showCloseButton>
          <DialogHeader>
            <DialogTitle>Товар-оборудование — редактирование</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3">
            <Input value={editName} onChange={(e) => setEditName(e.target.value)} placeholder="Название" />
            <Input value={editSku} onChange={(e) => setEditSku(e.target.value)} placeholder="SKU" />
            <label className="flex items-center justify-between rounded-md border px-3 py-2 text-sm">
              <span>Активный</span>
              <input type="checkbox" checked={editActive} onChange={(e) => setEditActive(e.target.checked)} />
            </label>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setEditOpen(false)}>
                Отмена
              </Button>
              <Button disabled={savingId != null} onClick={() => void saveEdit()}>
                Сохранить
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ItemsTab({ tenantSlug, isAdmin, statusTab, search }: ItemsProps) {
  const router = useRouter();
  const canExport = usePermissions().has("settings.tovar.copy");
  const pathname = usePathname();
  const productsBasePath = "/settings/products";
  const settingsAsidePx = pathname.startsWith("/settings/") ? 300 : 0;
  const qc = useQueryClient();
  const { confirm, dialog: confirmDialog } = useAppConfirm();
  const priceFileRef = useRef<HTMLInputElement>(null);
  const [page, setPage] = useState(1);
  const [categoryId, setCategoryId] = useState("");
  const [productGroupId, setProductGroupId] = useState("");
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [fullProductOpen, setFullProductOpen] = useState(false);
  const [fullProductId, setFullProductId] = useState<number | null>(null);
  const [columnDialogOpen, setColumnDialogOpen] = useState(false);
  const [voidTarget, setVoidTarget] = useState<ProductRow | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(() => new Set());

  const tablePrefs = useUserTablePrefs({
    tenantSlug,
    tableId: PRODUCT_ITEMS_TABLE_ID,
    defaultColumnOrder: [...PRODUCT_ITEMS_COLUMN_IDS],
    defaultPageSize: 10,
    allowedPageSizes: [10, 15, 20, 30, 50, 100]
  });
  const pageSize = tablePrefs.pageSize;

  const isActiveFilter = statusTab === "active" ? "true" : "false";

  const categoriesQ = useQuery({
    queryKey: ["product-categories", tenantSlug, "items-tab"],
    enabled: Boolean(tenantSlug),
    staleTime: STALE.reference,
    queryFn: async () => {
      const { data } = await api.get<{ data: { id: number; name: string }[] }>(
        `/api/${tenantSlug}/product-categories`
      );
      const rows = data.data ?? [];
      // Nom bo‘yicha dublikatlarni yashirish (import qoldig‘i)
      const seen = new Set<string>();
      const unique: { id: number; name: string }[] = [];
      for (const row of rows) {
        const key = row.name.trim().toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        unique.push(row);
      }
      return unique;
    }
  });

  useEffect(() => {
    if (!categoryId || !categoriesQ.data) return;
    if (!categoriesQ.data.some((c) => String(c.id) === categoryId)) {
      setCategoryId("");
    }
  }, [categoriesQ.data, categoryId]);

  const groupsQ = useQuery({
    queryKey: ["catalog-simple", "catalog/product-groups", tenantSlug, "items-filter", categoryId],
    enabled: Boolean(tenantSlug),
    staleTime: STALE.reference,
    queryFn: async () => {
      const params = new URLSearchParams({ page: "1", limit: "500", is_active: "true" });
      if (categoryId) params.set("category_id", categoryId);
      const { data } = await api.get<{ data: { id: number; name: string }[] }>(
        `/api/${tenantSlug}/catalog/product-groups?${params}`
      );
      return data.data;
    }
  });

  useEffect(() => {
    if (!productGroupId || !groupsQ.data) return;
    if (!groupsQ.data.some((g) => String(g.id) === productGroupId)) {
      setProductGroupId("");
    }
  }, [groupsQ.data, productGroupId]);

  const brandsQ = useQuery({
    queryKey: ["catalog-simple", "catalog/brands", tenantSlug, "items-bulk"],
    enabled: Boolean(tenantSlug) && isAdmin && selectedIds.size > 0,
    staleTime: STALE.reference,
    queryFn: async () => {
      const params = new URLSearchParams({ page: "1", limit: "500", is_active: "true" });
      const { data } = await api.get<{ data: { id: number; name: string }[] }>(
        `/api/${tenantSlug}/catalog/brands?${params}`
      );
      return data.data ?? [];
    }
  });

  const segmentsQ = useQuery({
    queryKey: ["catalog-simple", "catalog/segments", tenantSlug, "items-bulk"],
    enabled: Boolean(tenantSlug) && isAdmin && selectedIds.size > 0,
    staleTime: STALE.reference,
    queryFn: async () => {
      const params = new URLSearchParams({ page: "1", limit: "500", is_active: "true" });
      const { data } = await api.get<{ data: { id: number; name: string }[] }>(
        `/api/${tenantSlug}/catalog/segments?${params}`
      );
      return data.data ?? [];
    }
  });

  const kpiGroupsQ = useQuery({
    queryKey: ["kpi-groups", tenantSlug, "items-bulk"],
    enabled: Boolean(tenantSlug) && isAdmin && selectedIds.size > 0,
    staleTime: STALE.reference,
    queryFn: async () => {
      const params = new URLSearchParams({ is_active: "true" });
      const { data } = await api.get<{ data: { id: number; name: string }[] }>(
        `/api/${tenantSlug}/kpi-groups?${params.toString()}`
      );
      return (data.data ?? []).map((g) => ({ id: g.id, name: g.name }));
    }
  });

  const listQ = useQuery({
    queryKey: [
      "products",
      tenantSlug,
      "workspace",
      search,
      page,
      pageSize,
      categoryId,
      productGroupId,
      isActiveFilter
    ],
    enabled: Boolean(tenantSlug),
    staleTime: STALE.list,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(pageSize),
        include_prices: "true",
        is_active: isActiveFilter
      });
      if (search.trim()) params.set("search", search.trim());
      if (categoryId) params.set("category_id", categoryId);
      if (productGroupId) params.set("product_group_id", productGroupId);
      const { data } = await api.get<{
        data: ProductRow[];
        total: number;
        page: number;
        limit: number;
      }>(`/api/${tenantSlug}/products?${params}`);
      return data;
    }
  });

  useEffect(() => {
    setPage(1);
    setSelectedIds(new Set());
  }, [search, statusTab, pageSize, categoryId, productGroupId]);

  useEffect(() => {
    setSelectedIds(new Set());
  }, [page]);

  /** API `DELETE` mahsulotni bazadan olib tashlamaydi — faqat neaktiv qiladi. */
  const deactivateMut = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/api/${tenantSlug}/products/${id}`);
    },
    onSuccess: async () => {
      setVoidTarget(null);
      await qc.invalidateQueries({ queryKey: ["products", tenantSlug] });
    }
  });

  const activateMut = useMutation({
    mutationFn: async (id: number) => {
      await api.put(`/api/${tenantSlug}/products/${id}`, { is_active: true });
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["products", tenantSlug] });
    }
  });

  const bulkPatchMut = useMutation({
    mutationFn: async ({ ids, patch }: { ids: number[]; patch: Record<string, unknown> }) => {
      const { data } = await api.post<{
        updated: number;
        failed: Array<{ id: number; error: string }>;
      }>(`/api/${tenantSlug}/products/bulk-patch`, { product_ids: ids, patch });
      return {
        ok: data.updated,
        errors: data.failed.map((f) => `#${f.id}: ${f.error}`)
      };
    },
    onSuccess: async (res) => {
      await qc.invalidateQueries({ queryKey: ["products", tenantSlug] });
      if (res.errors.length) {
        setImportMsg(`Обновлено: ${res.ok}. Ошибки: ${res.errors.slice(0, 2).join("; ")}`);
      } else {
        setImportMsg(`Обновлено: ${res.ok} товар(ов)`);
        setSelectedIds(new Set());
      }
    },
    onError: (e: unknown) => setImportMsg(getUserFacingError(e, "Массовое обновление не удалось"))
  });

  const bulkKpiGroupMut = useMutation({
    mutationFn: async ({ ids, kpiGroupId }: { ids: number[]; kpiGroupId: number | null }) => {
      const { data } = await api.post<{ updated: number }>(
        `/api/${tenantSlug}/products/bulk-kpi-group`,
        { product_ids: ids, kpi_group_id: kpiGroupId }
      );
      return data;
    },
    onSuccess: async (res) => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["products", tenantSlug] }),
        qc.invalidateQueries({ queryKey: ["kpi-groups", tenantSlug] })
      ]);
      setImportMsg(`Группа KPI: обновлено ${res.updated} товар(ов)`);
      setSelectedIds(new Set());
    },
    onError: (e: unknown) => setImportMsg(getUserFacingError(e, "Не удалось назначить группу KPI"))
  });

  const priceImportMut = useMutation({
    mutationFn: async (file: File) => {
      const fd = new FormData();
      fd.append("file", file);
      const { data: body } = await api.post<{ upserted: number; errors: string[] }>(
        `/api/${tenantSlug}/products/prices/import`,
        fd
      );
      return body;
    },
    onSuccess: async (res) => {
      setImportMsg(`Цены: ${res.upserted}`);
      await qc.invalidateQueries({ queryKey: ["products", tenantSlug] });
      if (priceFileRef.current) priceFileRef.current.value = "";
    },
    onError: (e: unknown) => setImportMsg(getUserFacingError(e, "Ошибка импорта цен."))
  });

  const rows = listQ.data?.data ?? [];
  const total = listQ.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const allPageSelected = rows.length > 0 && rows.every((r) => selectedIds.has(r.id));
  const somePageSelected = selectedIds.size > 0 && !allPageSelected;

  function toggleRowSelected(id: number, checked: boolean) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function togglePageSelected(checked: boolean) {
    setSelectedIds(checked ? new Set(rows.map((r) => r.id)) : new Set());
  }

  function clearBulkSelection() {
    setSelectedIds(new Set());
  }

  function applyBulkPatch(patch: Record<string, unknown>) {
    const ids = Array.from(selectedIds);
    if (!ids.length) return;
    bulkPatchMut.mutate({ ids, patch });
  }

  function applyBulkKpiGroup(kpiGroupId: number | null) {
    const ids = Array.from(selectedIds);
    if (!ids.length) return;
    bulkKpiGroupMut.mutate({ ids, kpiGroupId });
  }

  function renderProductCell(colId: string, r: ProductRow): ReactNode {
    switch (colId) {
      case "name":
        return r.name;
      case "category":
        return <span className="text-xs text-muted-foreground">{r.category?.name ?? "—"}</span>;
      case "product_group":
        return <span className="text-xs text-muted-foreground">{r.product_group?.name ?? "—"}</span>;
      case "unit":
        return <span className="text-xs">{r.unit}</span>;
      case "qty_per_block":
        return r.qty_per_block != null ? (
          <span className="tabular-nums text-xs">
            {formatNumberGrouped(r.qty_per_block, { maxFractionDigits: 3 })}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        );
      case "sort_order":
        return (
          <span className="text-xs">
            {r.sort_order != null ? formatGroupedInteger(r.sort_order) : "—"}
          </span>
        );
      case "brand":
        return <span className="text-xs text-muted-foreground">{r.brand?.name ?? "—"}</span>;
      case "segment":
        return <span className="text-xs text-muted-foreground">{r.segment?.name ?? "—"}</span>;
      case "sku":
        return <span className="font-mono text-xs">{r.sku}</span>;
      case "ikpu_code":
        return <span className="font-mono text-xs">{r.ikpu_code ?? "—"}</span>;
      case "hs_code":
        return <span className="font-mono text-xs">{r.hs_code ?? "—"}</span>;
      case "price": {
        const pl = retailPriceLabel(r);
        return (
          <span className="font-mono text-xs">
            {pl === "—" ? pl : formatNumberGrouped(pl, { maxFractionDigits: 2 })}
          </span>
        );
      }
      default:
        return "—";
    }
  }

  function exportExcel() {
    const order = tablePrefs.visibleColumnOrder;
    const headers = order.map((id) => PRODUCT_ITEMS_COLUMNS.find((c) => c.id === id)?.label ?? id);
    const dataRows = rows.map((r) => order.map((colId) => productItemsExportCell(r, colId)));
    downloadXlsxSheet(
      `products_${new Date().toISOString().slice(0, 10)}.xlsx`,
      "Товары",
      headers,
      dataRows
    );
  }

  const inputCls =
    "flex h-9 rounded-md border border-input bg-background px-2 text-sm shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-2">
        <label className="grid shrink-0 gap-1 text-xs text-muted-foreground">
          <span className="leading-none">На странице</span>
          <select
            className={`${inputCls} h-9 min-w-[4rem]`}
            value={pageSize}
            onChange={(e) => {
              tablePrefs.setPageSize(Number(e.target.value));
              setPage(1);
            }}
          >
            {[10, 15, 20, 30, 50, 100].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <label className="grid shrink-0 gap-1 text-xs text-muted-foreground">
          <span className="leading-none">Категория</span>
          <select
            className={`${inputCls} min-w-[9rem]`}
            value={categoryId}
            onChange={(e) => {
              setCategoryId(e.target.value);
              setProductGroupId("");
            }}
          >
            <option value="">Все</option>
            {(categoriesQ.data ?? []).map((c) => (
              <option key={c.id} value={String(c.id)}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="grid shrink-0 gap-1 text-xs text-muted-foreground">
          <span className="leading-none">Группа товаров</span>
          <select
            className={`${inputCls} min-w-[9rem]`}
            value={productGroupId}
            onChange={(e) => setProductGroupId(e.target.value)}
          >
            <option value="">Все</option>
            {(groupsQ.data ?? []).map((c) => (
              <option key={c.id} value={String(c.id)}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        {isAdmin ? (
          <>
            <div className="relative shrink-0">
              <div className="flex">
                <Button
                  type="button"
                  size="sm"
                  className="h-9 rounded-r-none px-3"
                  onClick={() => {
                    setQuickAddOpen(true);
                    setAddMenuOpen(false);
                  }}
                >
                  Добавить
                </Button>
                <Button
                  type="button"
                  size="sm"
                  className="h-9 rounded-l-none border-l border-primary-foreground/30 px-2"
                  onClick={() => setAddMenuOpen((o) => !o)}
                  aria-expanded={addMenuOpen}
                  aria-label="Добавить меню"
                >
                  ▾
                </Button>
              </div>
                {addMenuOpen ? (
                  <div
                    className="absolute right-0 z-50 mt-1 min-w-[240px] rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-md"
                    role="menu"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      className="block w-full rounded px-3 py-2 text-left text-sm hover:bg-muted"
                      onClick={() => {
                        setAddMenuOpen(false);
                        router.push(`${productsBasePath}/add`);
                      }}
                    >
                      Полная форма
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className="block w-full rounded px-3 py-2 text-left text-sm hover:bg-muted"
                      onClick={() => {
                        setAddMenuOpen(false);
                        router.push(`${productsBasePath}/bulk`);
                      }}
                    >
                      Несколько товаров
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className="block w-full rounded px-3 py-2 text-left text-sm hover:bg-muted"
                      onClick={() => {
                        setAddMenuOpen(false);
                        router.push(`${productsBasePath}/excel`);
                      }}
                    >
                      Импорт из Excel
                    </button>
                  </div>
                ) : null}
            </div>
            <ExcelDropTarget
              disabled={priceImportMut.isPending}
              onFile={(f) => priceImportMut.mutate(f)}
            >
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-9"
                onClick={() => priceFileRef.current?.click()}
                disabled={priceImportMut.isPending}
              >
                Импорт цен
              </Button>
            </ExcelDropTarget>
          </>
        ) : null}
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-9 gap-1"
          onClick={() => setColumnDialogOpen(true)}
        >
          <ListOrdered className="h-4 w-4" />
          Столбцы
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-9 gap-1"
          onClick={() => void listQ.refetch()}
        >
          <RefreshCw className="h-4 w-4" />
          Обновить
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className={cn("h-9", !canExport && "hidden")}
          onClick={exportExcel}
          disabled={rows.length === 0}
        >
          Excel
        </Button>
        <input
          ref={priceFileRef}
          type="file"
          accept=".xlsx,.xls"
          className="hidden"
          onChange={(e) => {
            const f = pickFirstExcelFile(e.target.files);
            if (f) priceImportMut.mutate(f);
            e.target.value = "";
          }}
        />
      </div>

      {importMsg ? <p className="text-xs text-muted-foreground">{importMsg}</p> : null}

      <TableColumnSettingsDialog
        open={columnDialogOpen}
        onOpenChange={setColumnDialogOpen}
        title="Настройка столбцов"
        description="Видимые столбцы и порядок сохраняются для вашей учётной записи (на сервере)."
        columns={PRODUCT_ITEMS_COLUMNS}
        columnOrder={tablePrefs.columnOrder}
        hiddenColumnIds={tablePrefs.hiddenColumnIds}
        saving={tablePrefs.saving}
        onSave={(next) => tablePrefs.saveColumnLayout(next)}
        onReset={() => tablePrefs.resetColumnLayout()}
      />

      <p className="text-xs text-muted-foreground">
        <Link href="/settings/product-categories" className="text-primary underline-offset-4 hover:underline">
          Категория продукта
        </Link>{" "}
        — иерархия; здесь «группа товаров» — отдельный справочник (вкладка).
      </p>

      {listQ.isError ? (
        <QueryErrorState
          message={getUserFacingError(listQ.error, "Не удалось загрузить товары.")}
          onRetry={() => void listQ.refetch()}
        />
      ) : (
        <div className={cn("-mx-3 overflow-x-auto border-t border-border/80 sm:-mx-4", selectedIds.size > 0 && "pb-24")}>
          <table className="w-full min-w-[720px] text-sm">
            <thead className="app-table-thead text-left">
              <tr>
                {isAdmin ? (
                  <th className="w-10 px-2 py-2">
                    <input
                      type="checkbox"
                      className="size-3.5 accent-primary"
                      checked={allPageSelected}
                      ref={(el) => {
                        if (el) el.indeterminate = somePageSelected;
                      }}
                      aria-label="Выбрать все на странице"
                      onChange={(e) => togglePageSelected(e.target.checked)}
                    />
                  </th>
                ) : null}
                {tablePrefs.visibleColumnOrder.map((colId) => {
                  const label = PRODUCT_ITEMS_COLUMNS.find((c) => c.id === colId)?.label ?? colId;
                  return (
                    <th
                      key={colId}
                      className={cn("px-2 py-2 font-medium", colId === "price" && "text-right")}
                    >
                      {label}
                    </th>
                  );
                })}
                <th className="px-2 py-2 text-right font-medium"> </th>
              </tr>
            </thead>
            <tbody>
              {listQ.isLoading ? (
                <tr>
                  <td
                    colSpan={tablePrefs.visibleColumnOrder.length + 1 + (isAdmin ? 1 : 0)}
                    className="px-3 py-6 text-center text-muted-foreground"
                  >
                    Загрузка…
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={tablePrefs.visibleColumnOrder.length + 1 + (isAdmin ? 1 : 0)}
                    className="px-3 py-8 text-center text-muted-foreground"
                  >
                    Пусто
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr
                    key={r.id}
                    className={cn("border-t", selectedIds.has(r.id) && "bg-[var(--salec-color-soft-success)]/60")}
                  >
                    {isAdmin ? (
                      <td className="px-2 py-1.5 text-center">
                        <input
                          type="checkbox"
                          className="size-3.5 accent-primary"
                          checked={selectedIds.has(r.id)}
                          aria-label={`Выбрать ${r.name}`}
                          onChange={(e) => toggleRowSelected(r.id, e.target.checked)}
                        />
                      </td>
                    ) : null}
                    {tablePrefs.visibleColumnOrder.map((colId) => (
                      <td
                        key={colId}
                        className={cn(
                          "px-2 py-1.5",
                          colId === "price" && "text-right"
                        )}
                      >
                        {renderProductCell(colId, r)}
                      </td>
                    ))}
                    <td className="px-2 py-1.5 text-right">
                      {isAdmin ? (
                        <TableRowActionGroup className="justify-end" ariaLabel="Товар">
                          <Button
                            type="button"
                            size="icon-sm"
                            variant="outline"
                            className="text-muted-foreground hover:text-foreground"
                            title="Редактировать"
                            aria-label="Редактировать"
                            onClick={() => {
                              setFullProductId(r.id);
                              setFullProductOpen(true);
                            }}
                          >
                            <Pencil className="size-3.5" aria-hidden />
                          </Button>
                          {statusTab === "active" ? (
                            <Button
                              type="button"
                              size="icon-sm"
                              variant="outline"
                              className="text-amber-800 hover:bg-amber-500/15 hover:text-amber-900 dark:text-amber-200 dark:hover:bg-amber-500/20"
                              disabled={deactivateMut.isPending}
                              title="Деактивировать"
                              aria-label="Деактивировать"
                              onClick={() => setVoidTarget(r)}
                            >
                              <Ban className="size-3.5" aria-hidden />
                            </Button>
                          ) : (
                            <Button
                              type="button"
                              size="icon-sm"
                              variant="outline"
                              className="text-[var(--salec-color-soft-on-success)] hover:bg-[var(--salec-color-status-success)]/15 hover:text-[var(--salec-color-soft-on-success)] dark:text-[var(--salec-color-action-primary)] dark:hover:bg-[var(--salec-color-status-success)]/20"
                              disabled={activateMut.isPending}
                              title="Восстановить"
                              aria-label="Восстановить"
                              onClick={() => {
                                void (async () => {
                                  const ok = await confirm({
                                    title: "Восстановить",
                                    message: `Восстановить «${r.name}»?`,
                                    confirmLabel: "Да",
                                    cancelLabel: "Нет",
                                    destructive: false
                                  });
                                  if (ok) activateMut.mutate(r.id);
                                })();
                              }}
                            >
                              <RotateCcw className="size-3.5" aria-hidden />
                            </Button>
                          )}
                        </TableRowActionGroup>
                      ) : null}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {isAdmin ? (
        <ProductsItemsBulkToolbar
          selectedCount={selectedIds.size}
          settingsAsidePx={settingsAsidePx}
          categories={categoriesQ.data ?? []}
          groups={groupsQ.data ?? []}
          brands={brandsQ.data ?? []}
          segments={segmentsQ.data ?? []}
          kpiGroups={kpiGroupsQ.data ?? []}
          onApply={applyBulkPatch}
          onApplyKpiGroup={applyBulkKpiGroup}
          onClear={clearBulkSelection}
          busy={bulkPatchMut.isPending || bulkKpiGroupMut.isPending}
          feedback={importMsg}
        />
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          {total
            ? `Показано ${formatGroupedInteger((page - 1) * pageSize + 1)}–${formatGroupedInteger(Math.min(page * pageSize, total))} / ${formatGroupedInteger(total)}`
            : ""}
        </span>
        <div className="flex gap-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            ←
          </Button>
          <span className="px-2 py-1">
            {formatGroupedInteger(page)} / {formatGroupedInteger(totalPages)}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            →
          </Button>
        </div>
      </div>

      <ProductQuickAddDialog
        open={quickAddOpen}
        onOpenChange={setQuickAddOpen}
        tenantSlug={tenantSlug}
        onDone={() => void qc.invalidateQueries({ queryKey: ["products", tenantSlug] })}
      />

      <SoftVoidConfirmDialog
        open={voidTarget != null}
        onClose={() => {
          if (deactivateMut.isPending) return;
          setVoidTarget(null);
        }}
        onConfirm={async () => {
          if (voidTarget) await deactivateMut.mutateAsync(voidTarget.id);
        }}
        title="Деактивировать товар"
        description={
          voidTarget
            ? `«${voidTarget.name}» будет деактивирован и скрыт из активного списка. Данные не удаляются.`
            : "Товар будет деактивирован."
        }
        reasonRequired={false}
        reasonPlaceholder="Комментарий (необязательно)"
        confirmLabel="Деактивировать"
        pending={deactivateMut.isPending}
        consequences={["Товар останется в базе и доступен во вкладке «Не активный»"]}
      />
      {confirmDialog}

      <Dialog
        open={fullProductOpen}
        onOpenChange={(o) => {
          setFullProductOpen(o);
          if (!o) setFullProductId(null);
        }}
      >
        <DialogContent
          className="max-h-[min(90vh,900px)] w-full max-w-2xl gap-0 overflow-y-auto p-0 sm:max-w-2xl"
          showCloseButton
        >
          <DialogHeader className="sr-only">
            <DialogTitle>
              {fullProductId != null ? "Редактировать товар" : "Новый товар"}
            </DialogTitle>
          </DialogHeader>
          {tenantSlug ? (
            <ProductForm
              tenantSlug={tenantSlug}
              mode={fullProductId != null ? "edit" : "create"}
              productId={fullProductId}
              layout="modal"
              onSuccess={() => {
                setFullProductOpen(false);
                setFullProductId(null);
                void qc.invalidateQueries({ queryKey: ["products", tenantSlug] });
              }}
              onCancel={() => {
                setFullProductOpen(false);
                setFullProductId(null);
              }}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

type WorkspaceProps = {
  /** Sozlamalar yon paneli (Категория продукта, …); PageHeader tashqarida bo‘lsa false */
  showSettingsNav?: boolean;
  hideOuterHeader?: boolean;
};

function ProductsCatalogWorkspaceInner({
  showSettingsNav = false,
  hideOuterHeader = false
}: WorkspaceProps) {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const qc = useQueryClient();
  const tenantSlug = useAuthStore((s) => s.tenantSlug);
  const hydrated = useAuthStoreHydrated();
  const role = useEffectiveRole();
  const isAdmin = isAdminOrOperatorLikeRole(role);

  const tabRaw = searchParams.get("tab");
  const tab: TabId = isTabId(tabRaw) ? tabRaw : "items";

  const [statusTab, setStatusTab] = useState<"active" | "inactive">("active");
  const [search, setSearch] = useState("");
  const pageSize = 10;

  function setTab(next: TabId) {
    const p = new URLSearchParams(searchParams.toString());
    p.set("tab", next);
    router.replace(`${pathname}?${p}`, { scroll: false });
  }

  const main = useMemo(() => {
    switch (tab) {
      case "items":
        return (
          <ItemsTab
            tenantSlug={tenantSlug}
            isAdmin={isAdmin}
            statusTab={statusTab}
            search={search}
          />
        );
      case "equipment-items":
        return (
          <EquipmentItemsTab
            tenantSlug={tenantSlug}
            statusTab={statusTab}
            search={search}
          />
        );
      case "product-groups":
        return (
          <CatalogSimpleTab
            tenantSlug={tenantSlug}
            isAdmin={isAdmin}
            apiPath="catalog/product-groups"
            title="Справочник групп товаров"
            addLabel="Добавить"
            statusTab={statusTab}
            search={search}
            pageSize={pageSize}
          />
        );
      case "interchangeable":
        return (
          <CatalogInterchangeableTab
            tenantSlug={tenantSlug}
            isAdmin={isAdmin}
            statusTab={statusTab}
            search={search}
            pageSize={pageSize}
          />
        );
      case "brands":
        return (
          <CatalogSimpleTab
            tenantSlug={tenantSlug}
            isAdmin={isAdmin}
            apiPath="catalog/brands"
            title="Бренды"
            addLabel="Добавить"
            statusTab={statusTab}
            search={search}
            pageSize={pageSize}
          />
        );
      case "manufacturers":
        return (
          <CatalogSimpleTab
            tenantSlug={tenantSlug}
            isAdmin={isAdmin}
            apiPath="catalog/manufacturers"
            title="Производители"
            addLabel="Добавить"
            statusTab={statusTab}
            search={search}
            pageSize={pageSize}
          />
        );
      case "segments":
        return (
          <CatalogSimpleTab
            tenantSlug={tenantSlug}
            isAdmin={isAdmin}
            apiPath="catalog/segments"
            title="Сегменты"
            addLabel="Добавить"
            statusTab={statusTab}
            search={search}
            pageSize={pageSize}
          />
        );
      default:
        return null;
    }
  }, [tab, tenantSlug, isAdmin, statusTab, search, pageSize]);

  const headerBlock = hideOuterHeader ? null : (
    <PageHeader
      title="Продукты"
      description="Каталог и справочники. Категории: /settings/product-categories."
      actions={
        <Link className={cn(buttonVariants({ variant: "outline", size: "sm" }))} href="/dashboard">
          Панель управления
        </Link>
      }
    />
  );

  const shell = (
    <div className="space-y-4">
      {headerBlock}

      <div className="orders-hub-section orders-hub-section--table">
        <Card className="overflow-hidden rounded-none border-0 bg-transparent shadow-none hover:shadow-none">
          <CardContent className="p-0">
            <div className="flex flex-wrap gap-1 border-b border-border bg-muted/25 px-3 py-2 sm:px-4">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={cn(
                    "rounded-md px-3 py-1.5 text-sm transition-colors",
                    tab === t.id
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                  onClick={() => setTab(t.id)}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-1 border-b border-border/80 px-3 py-2 sm:px-4">
              <button
                type="button"
                className={cn(
                  "rounded px-2 py-1 text-xs",
                  statusTab === "active" ? "border-b-2 border-primary font-medium" : "text-muted-foreground"
                )}
                onClick={() => setStatusTab("active")}
              >
                Активный
              </button>
              {isSoftVoidUiEnabled() ? (
                <button
                  type="button"
                  className={cn(
                    "rounded px-2 py-1 text-xs",
                    statusTab === "inactive" ? "border-b-2 border-primary font-medium" : "text-muted-foreground"
                  )}
                  onClick={() => setStatusTab("inactive")}
                >
                  Не активный / Архив
                </button>
              ) : null}
            </div>

            <div className="table-toolbar flex flex-wrap items-end gap-2 border-b border-border/80 bg-muted/30 px-3 py-2 sm:px-4">
              <Input
                className="h-9 max-w-xs bg-background"
                placeholder="Поиск"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9 shrink-0"
                onClick={() => {
                  void qc.invalidateQueries({ queryKey: ["products", tenantSlug] });
                  void qc.invalidateQueries({ queryKey: ["catalog-simple"] });
                  void qc.invalidateQueries({ queryKey: ["catalog-interchangeable", tenantSlug] });
                }}
              >
                Обновить
              </Button>
            </div>

            <div className="px-3 pb-3 pt-2 sm:px-4">
              {!hydrated ? (
                <p className="text-sm text-muted-foreground">Загрузка сессии…</p>
              ) : !tenantSlug ? (
                <p className="text-sm text-destructive">Организация не выбрана</p>
              ) : (
                main
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );

  if (showSettingsNav) {
    return <SettingsWorkspace>{shell}</SettingsWorkspace>;
  }
  return shell;
}

export function ProductsCatalogWorkspace(props: WorkspaceProps) {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Загрузка…</p>}>
      <ProductsCatalogWorkspaceInner {...props} />
    </Suspense>
  );
}
