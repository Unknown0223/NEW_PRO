"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Copy, Cpu, KeyRound, Plus, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { activeBranchNamesFromProfile, branchLabelLookup, branchVisibleName, type BranchRefRow } from "@/lib/branch-options";
import { useAuthStore } from "@/lib/auth-store";
import { getUserFacingError } from "@/lib/error-utils";
import { usePermissions } from "@/lib/use-permissions";

type DeviceRow = {
  id: number;
  name: string;
  vendor: string;
  serial_no: string | null;
  branch: string | null;
  pairing_code: string | null;
  tunnel_url: string | null;
  status: string;
  is_confirmed: boolean;
  is_linked: boolean;
  has_token: boolean;
  device_token: string | null;
  synced_faces_count: number;
  last_seen_at: string | null;
  terminal_password?: string | null;
  recovery_email?: string | null;
  terminal_ip?: string | null;
  pending_confirm?: boolean;
};

const VENDORS = [{ value: "kiosk", label: "Киоск" }] as const;

function vendorLabel(value: string): string {
  return VENDORS.find((v) => v.value === value)?.label ?? value;
}

async function copyText(value: string) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return;
    }
  } catch {
    /* clipboard API can fail when the tab is not focused */
  }
  const el = document.createElement("textarea");
  el.value = value;
  el.setAttribute("readonly", "");
  el.style.position = "fixed";
  el.style.left = "-9999px";
  document.body.appendChild(el);
  el.select();
  document.execCommand("copy");
  el.remove();
}

function CopyField({ label, value }: { label: string; value: string }) {
  const [ok, setOk] = useState(false);
  return (
    <div className="flex items-center gap-2 rounded-md border bg-background px-2 py-1.5">
      <div className="min-w-0 flex-1">
        <div className="text-[10px] uppercase text-muted-foreground">{label}</div>
        <div className="truncate font-mono text-[12px] font-bold">{value}</div>
      </div>
      <Button
        size="sm"
        variant="outline"
        className="h-7 shrink-0 px-2"
        onClick={() =>
          void copyText(value).then(() => {
            setOk(true);
            window.setTimeout(() => setOk(false), 1500);
          })
        }
      >
        {ok ? <Check className="size-3.5 text-[var(--salec-color-action-primary)]" /> : <Copy className="mr-1 size-3.5" />}
        {ok ? "Скопировано" : "Копировать"}
      </Button>
    </div>
  );
}

export function TabelDevicesWorkspace() {
  const { tenantSlug } = useAuthStore();
  const perms = usePermissions();
  const canCreate = perms.has("tabel.ustroystva.create");
  const canUpdate = perms.has("tabel.ustroystva.update");
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [vendor] = useState("kiosk");
  const [branch, setBranch] = useState("");
  const [serialNo, setSerialNo] = useState("");
  const [openId, setOpenId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeviceRow | null>(null);
  const [notice, setNotice] = useState<{ title: string; pairing?: string; token?: string } | null>(null);

  const branchesQ = useQuery({
    queryKey: ["settings", "profile", tenantSlug, "tabel-devices-branches"],
    enabled: Boolean(tenantSlug),
    queryFn: async () => {
      const { data } = await api.get<{ references?: { branches?: BranchRefRow[] } }>(`/api/${tenantSlug}/settings/profile`);
      return data.references?.branches ?? [];
    }
  });
  const branchNames = useMemo(() => activeBranchNamesFromProfile(branchesQ.data ?? []), [branchesQ.data]);
  const branchLookup = useMemo(() => branchLabelLookup(branchesQ.data ?? []), [branchesQ.data]);

  const devicesQ = useQuery({
    queryKey: ["tabel", "devices", tenantSlug],
    enabled: Boolean(tenantSlug),
    queryFn: async () => {
      const { data } = await api.get<{ data: { items: DeviceRow[] } }>(`/api/${tenantSlug}/tabel/devices`);
      return data.data.items ?? [];
    },
    refetchInterval: (query) => ((query.state.data ?? []).some((d) => !d.is_linked) ? 4000 : false)
  });

  const createMut = useMutation({
    mutationFn: async () => {
      const { data } = await api.post<{ data: { pairing_code: string; device_token: string } }>(
        `/api/${tenantSlug}/tabel/devices`,
        {
          name,
          vendor,
          branch: branch.trim() || null,
          serial_no: serialNo.trim() || null
        }
      );
      return data.data;
    },
    onSuccess: async (res) => {
      setName("");
      setNotice({
        title: "Киоск создан.",
        pairing: res.pairing_code,
        token: res.device_token
      });
      await qc.invalidateQueries({ queryKey: ["tabel", "devices", tenantSlug] });
    }
  });

  const tokenMut = useMutation({
    mutationFn: async (id: number) => {
      const { data } = await api.post<{ data: { device_token: string } }>(`/api/${tenantSlug}/tabel/devices/${id}/issue-token`, {});
      return data.data;
    },
    onSuccess: async (res) => {
      setNotice({ title: "Токен создан. Скопируйте и вставьте в терминал (X-Device-Token).", token: res.device_token });
      await qc.invalidateQueries({ queryKey: ["tabel", "devices", tenantSlug] });
    }
  });

  const confirmMut = useMutation({
    mutationFn: async (id: number) => {
      await api.post(`/api/${tenantSlug}/tabel/devices/${id}/confirm`, {});
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["tabel", "devices", tenantSlug] });
    }
  });

  const delMut = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/api/${tenantSlug}/tabel/devices/${id}`);
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["tabel", "devices", tenantSlug] });
    }
  });

  return (
    <div className="space-y-4">
      <div className="rounded-xl border bg-card p-4 shadow-sm">
        <PageHeader
          headingId="tabel-devices-title"
          className="border-0 pb-0"
          title="Бригадный киоск"
          description="Точка киоска для отметки сотрудников руководителем. Терминал Face ID отключён."
        />
        {notice ? (
          <div className="mt-3 space-y-2 rounded-lg border border-[color-mix(in_srgb,var(--salec-color-soft-success)_40%,transparent)] bg-[var(--salec-color-soft-success)] p-3 text-[var(--salec-color-soft-on-success)]">
            <div className="text-xs font-bold">{notice.title}</div>
            {notice.pairing ? <CopyField label="Код привязки (Pairing Code)" value={notice.pairing} /> : null}
            {notice.token ? <CopyField label="X-Device-Token" value={notice.token} /> : null}
          </div>
        ) : null}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-5">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium">Название киоска / точки</label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Главный вход / Склад Андижан" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Филиал</label>
            <select className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm" value={branch} onChange={(e) => setBranch(e.target.value)}>
              <option value="">Не выбран</option>
              {branchNames.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end gap-2">
            <Input value={serialNo} onChange={(e) => setSerialNo(e.target.value)} placeholder="Серийный №" />
            <Button
              size="sm"
              disabled={!canCreate || !name.trim() || createMut.isPending}
              onClick={() => void createMut.mutateAsync().catch((e) => window.alert(getUserFacingError(e, "Ошибка")))}
            >
              <Plus className="size-4" />
            </Button>
          </div>
        </div>
        {(devicesQ.data ?? []).some((d) => d.pending_confirm) ? (
          <div className="mt-4 rounded-lg border border-amber-400 bg-amber-50 px-3 py-2 text-sm font-medium text-amber-950">
            Есть запрос на подтверждение: {(devicesQ.data ?? []).filter((d) => d.pending_confirm).map((d) => d.name).join(", ")}. Нажмите «Подтвердить» в строке терминала.
          </div>
        ) : null}
      </div>

      {(() => {
        const open = (devicesQ.data ?? []).find((d) => d.id === openId);
        if (!open) return null;
        return (
          <div className="rounded-xl border bg-card p-4 shadow-sm">
            <div className="mb-3 flex items-start justify-between gap-3">
              <div>
                <div className="text-base font-bold">{open.name}</div>
                <div className="text-xs text-muted-foreground">
                  {vendorLabel(open.vendor)}
                  {open.branch ? ` · ${branchVisibleName(open.branch, branchLookup) ?? ""}` : ""}
                </div>
              </div>
              <Button size="sm" variant="ghost" onClick={() => setOpenId(null)}>Закрыть</Button>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {open.pairing_code ? <CopyField label="Код привязки" value={open.pairing_code} /> : null}
              {open.serial_no ? <CopyField label="Серийный №" value={open.serial_no} /> : null}
              {open.is_linked && open.device_token ? <CopyField label="X-Device-Token" value={open.device_token} /> : null}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {open.pending_confirm ? (
                <Button size="sm" disabled={!canUpdate || confirmMut.isPending} onClick={() => void confirmMut.mutateAsync(open.id)}>Подтвердить подключение</Button>
              ) : null}
              <span className={`rounded px-2 py-1 text-[11px] font-semibold ${open.is_linked ? "bg-[var(--salec-color-soft-success)] text-[var(--salec-color-soft-on-success)]" : "bg-amber-100 text-amber-800"}`}>
                {open.pending_confirm ? "Ждёт подтверждения" : open.is_linked ? "Подключён" : "Ожидает"}
              </span>
            </div>
          </div>
        );
      })()}

      <div className="overflow-x-auto rounded-xl border bg-card shadow-sm">
        <table className="w-full text-left text-xs">
          <thead className="border-b bg-muted/50 text-[11px] font-semibold uppercase text-muted-foreground">
            <tr>
              <th className="px-3 py-2.5">Устройство</th>
              <th className="px-3 py-2.5">Тип / Филиал</th>
              <th className="px-3 py-2.5">Код привязки</th>
              <th className="px-3 py-2.5">Токен</th>
              <th className="px-3 py-2.5">Статус</th>
              <th className="px-3 py-2.5 text-right">Действие</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {(devicesQ.data ?? []).length === 0 ? (
              <tr>
                <td colSpan={6} className="px-3 py-6 text-center text-muted-foreground">
                  Киосков пока нет.
                </td>
              </tr>
            ) : null}
            {(devicesQ.data ?? []).map((dev) => (
              <tr key={dev.id}>
                <td className="px-3 py-2.5 font-semibold">
                  <button type="button" className="text-left hover:underline" onClick={() => setOpenId(dev.id)}>
                    <Cpu className="mr-1.5 inline size-4 text-[var(--salec-color-status-success)]" />
                    {dev.name}
                  </button>
                </td>
                <td className="px-3 py-2.5">
                  {vendorLabel(dev.vendor)}
                  {dev.branch ? ` · ${branchVisibleName(dev.branch, branchLookup) ?? ""}` : ""}
                </td>
                <td className="px-3 py-2.5">{dev.pairing_code ? <CopyField label="Pairing" value={dev.pairing_code} /> : "—"}</td>
                <td className="min-w-[220px] px-3 py-2.5">
                  {!dev.is_linked ? (
                    <span className="text-[11px] text-muted-foreground">После подключения киоска</span>
                  ) : dev.device_token ? (
                    <CopyField label="X-Device-Token" value={dev.device_token} />
                  ) : (
                    <span className="text-[11px] text-muted-foreground">{dev.has_token ? "Токен скрыт — создайте новый" : "Токен ещё не создан"}</span>
                  )}
                </td>
                <td className="px-3 py-2.5">
                  <span
                    className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                      dev.is_linked ? "bg-[var(--salec-color-soft-success)] text-[var(--salec-color-soft-on-success)]" : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {dev.pending_confirm ? "Ждёт подтверждения" : dev.is_linked ? "Подключён" : "Ожидает"}
                  </span>
                </td>
                <td className="px-3 py-2.5 text-right">
                  <div className="inline-flex flex-wrap justify-end gap-1">
                    {dev.pending_confirm ? (
                      <Button size="sm" className="h-7 px-2" disabled={!canUpdate || confirmMut.isPending} onClick={() => void confirmMut.mutateAsync(dev.id)}>
                        Подтвердить
                      </Button>
                    ) : null}
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 px-2"
                      disabled={!canUpdate || !dev.is_linked || tokenMut.isPending}
                      title={dev.is_linked ? "Создать или заменить токен" : "Сначала подключите терминал"}
                      onClick={() => void tokenMut.mutateAsync(dev.id).catch((e) => window.alert(getUserFacingError(e, "Ошибка")))}
                    >
                      <KeyRound className="mr-1 size-3" />
                      {dev.has_token ? "Новый токен" : "Создать токен"}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 text-rose-600"
                      disabled={!canUpdate}
                      onClick={() => setDeleteTarget(dev)}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Dialog open={deleteTarget != null} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
        <DialogContent className="sm:max-w-md" showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Удалить киоск</DialogTitle>
            <DialogDescription>
              {deleteTarget ? `Киоск «${deleteTarget.name}» будет удалён из списка.` : ""}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:justify-end">
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>Отмена</Button>
            <Button
              variant="destructive"
              disabled={!deleteTarget || delMut.isPending}
              onClick={() => {
                if (!deleteTarget) return;
                const id = deleteTarget.id;
                setDeleteTarget(null);
                if (openId === id) setOpenId(null);
                void delMut.mutateAsync(id);
              }}
            >
              Удалить
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
