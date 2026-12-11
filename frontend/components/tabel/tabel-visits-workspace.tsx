"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, Camera, Clock, LogIn, LogOut, Users } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { accessRoleLabel } from "@/lib/access-role-label";
import { useAuthStore } from "@/lib/auth-store";
import { dayMarksHref } from "@/lib/tabel/day-marks-link";

type StaffRow = {
  id: number;
  name: string;
  branch: string | null;
  role: string;
  status: string;
  late_minutes: number;
  late_excused: boolean;
  punch_id: number | null;
  first_in_at: string | null;
  last_out_at: string | null;
  has_photo: boolean;
};

type VisitDashboard = {
  date: string;
  today?: string;
  time_zone?: string;
  kpi: {
    headcount: number;
    present: number;
    present_prev: number;
    away: number;
    away_prev: number;
    late: number;
    late_prev: number;
  };
  month: Array<{ day: number; present: number; absent: number }>;
  branches: Array<{ name: string; count: number }>;
  staff?: StaffRow[];
  recent: Array<{
    id: number;
    name: string;
    branch: string | null;
    role: string;
    punch_id: number | null;
    status?: string;
    first_in_at?: string | null;
    has_photo?: boolean;
  }>;
  activity: Array<{
    id: number;
    at: string;
    direction: "IN" | "OUT";
    source: string;
    name: string;
    branch: string | null;
    role?: string;
    has_terminal_photo: boolean;
  }>;
  absences: Array<{ id: number; name: string; type: string; from: string; to: string }>;
};

const ABSENCE_LABEL: Record<string, string> = {
  vacation: "Отпуск",
  sick: "Больничный",
  trip: "Командировка",
  unpaid_leave: "Неоплачиваемый",
  overtime: "Сверхурочные",
  weekend_work: "Выходной",
  early_leave: "Ранний уход"
};

const STATUS_LABEL: Record<string, string> = {
  worked: "На работе",
  late: "Опоздание",
  half_day: "Полдня",
  overtime: "Переработка",
  weekend_work: "Выходной",
  remote: "Удалённо",
  early_leave: "Ранний уход",
  absent: "Нет",
  no_mark: "Без отметки",
  vacation: "Отпуск",
  sick: "Больничный",
  trip: "Командировка",
  unpaid_leave: "Б/С",
  excused_absent: "Уважит."
};

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join("")
    .toUpperCase();
}

function timeLabel(iso: string, timeZone: string) {
  return new Date(iso).toLocaleTimeString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone
  });
}

function roleText(raw: string | null | undefined) {
  const t = (raw ?? "").trim();
  if (!t || t === "—") return "—";
  const labeled = accessRoleLabel(t);
  return labeled !== t ? labeled : t;
}

function TerminalPhoto({ punchId, name }: { punchId: number | null; name: string }) {
  const tenantSlug = useAuthStore((s) => s.tenantSlug ?? "");
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!punchId || !tenantSlug) return;
    let objectUrl = "";
    let cancelled = false;
    void api
      .get<Blob>(`/api/${tenantSlug}/tabel/marks/${punchId}/media/photo_front`, { responseType: "blob" })
      .then((res) => {
        objectUrl = URL.createObjectURL(res.data);
        if (!cancelled) setUrl(objectUrl);
      })
      .catch(() => {
        if (!cancelled) setUrl(null);
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [punchId, tenantSlug]);

  if (url) return <img src={url} alt="" className="size-10 rounded-full object-cover" />;
  return (
    <span className="flex size-10 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">
      {initials(name) || "•"}
    </span>
  );
}

function Kpi({ label, value, prev, icon }: { label: string; value: number; prev: number; icon: ReactNode }) {
  const delta = value - prev;
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between text-sm text-slate-500">
        <span>{label}</span>
        {icon}
      </div>
      <div className="mt-2 text-3xl font-semibold tabular-nums">{value}</div>
      <div className="mt-1 text-xs text-slate-500">
        вчера {prev}
        {delta === 0 ? "" : delta > 0 ? ` · +${delta}` : ` · ${delta}`}
      </div>
    </Card>
  );
}

export function TabelVisitsWorkspace() {
  const tenantSlug = useAuthStore((s) => s.tenantSlug ?? "");
  const [date, setDate] = useState("");
  const [staffQ, setStaffQ] = useState("");
  const query = useQuery({
    queryKey: ["tabel", "visit-dashboard", tenantSlug, date],
    enabled: Boolean(tenantSlug),
    queryFn: async () => {
      const { data } = await api.get<{ data: VisitDashboard }>(`/api/${tenantSlug}/tabel/visit-dashboard`, {
        params: date ? { date } : undefined
      });
      return data.data;
    },
    refetchInterval: 60_000
  });

  const data = query.data;
  const tz = data?.time_zone || "Asia/Tashkent";
  const maxBar = Math.max(1, ...(data?.month.map((row) => row.present + row.absent) ?? [1]));
  const maxBranch = Math.max(1, ...(data?.branches.map((row) => row.count) ?? [1]));
  const focusDate = date || data?.date || "";

  const staff = useMemo(() => {
    const list = data?.staff ?? [];
    const needle = staffQ.trim().toLowerCase();
    if (!needle) return list;
    return list.filter((row) =>
      [row.name, row.branch, row.role, row.status].filter(Boolean).some((v) => String(v).toLowerCase().includes(needle))
    );
  }, [data?.staff, staffQ]);

  useEffect(() => {
    if (!date && data?.date) setDate(data.date);
  }, [data?.date, date]);

  return (
    <div className="space-y-4">
      <PageHeader
        headingId="tabel-visits-title"
        title="Статистика посещений"
        description="Снимок только с отметки (photo_front). Аватар сотрудника не подставляется."
        actions={
          <div className="flex flex-wrap items-center gap-2 text-sm">
          <input
            type="date"
            className="h-9 rounded-md border px-2"
            value={date || data?.date || ""}
            max={data?.today || data?.date}
            onChange={(e) => setDate(e.target.value)}
          />
          <Link href="/tabel/marks" className="rounded-md border px-3 py-1.5 hover:bg-slate-50">
            Журнал отметок
          </Link>
          <Link href="/reports/staff-attendance" className="rounded-md border px-3 py-1.5 hover:bg-slate-50">
            Отчёт
          </Link>
          <Link href="/tabel/devices" className="rounded-md border px-3 py-1.5 hover:bg-slate-50">
            Терминалы
          </Link>
          </div>
        }
      />

      {query.isError ? <Card className="p-4 text-sm text-red-700">Не удалось загрузить статистику.</Card> : null}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Сотрудники" value={data?.kpi.headcount ?? 0} prev={data?.kpi.headcount ?? 0} icon={<Users className="size-4" />} />
        <Kpi label="На работе" value={data?.kpi.present ?? 0} prev={data?.kpi.present_prev ?? 0} icon={<LogIn className="size-4" />} />
        <Kpi label="Отсутствуют" value={data?.kpi.away ?? 0} prev={data?.kpi.away_prev ?? 0} icon={<CalendarDays className="size-4" />} />
        <Kpi label="Опоздания" value={data?.kpi.late ?? 0} prev={data?.kpi.late_prev ?? 0} icon={<Clock className="size-4" />} />
      </div>

      <div className="grid gap-3 xl:grid-cols-[minmax(0,1.4fr)_minmax(280px,0.8fr)]">
        <Card className="p-4">
          <h2 className="text-sm font-semibold">Посещаемость за месяц</h2>
          <div className="mt-4 flex h-40 items-end gap-1">
            {(data?.month ?? []).map((row) => (
              <div
                key={row.day}
                className="flex h-full min-w-0 flex-1 flex-col justify-end gap-0.5"
                title={`${row.day}: на работе ${row.present}, нет ${row.absent}`}
              >
                <div className="rounded-sm bg-[var(--salec-color-action-primary)]" style={{ height: `${Math.max(2, (row.present / maxBar) * 100)}%` }} />
                {row.absent > 0 ? (
                  <div className="rounded-sm bg-slate-200" style={{ height: `${Math.max(1, (row.absent / maxBar) * 100)}%` }} />
                ) : null}
              </div>
            ))}
          </div>
          <div className="mt-2 text-xs text-slate-500">{data?.date ?? "—"} · бирюзовый — отметились · серый — без отметки</div>
        </Card>

        <Card className="p-4">
          <h2 className="text-sm font-semibold">По филиалам</h2>
          <div className="mt-3 space-y-2">
            {(data?.branches ?? []).map((row) => (
              <div key={row.name}>
                <div className="flex justify-between text-sm">
                  <span className="truncate">{row.name}</span>
                  <span className="tabular-nums text-slate-500">{row.count}</span>
                </div>
                <div className="mt-1 h-1.5 rounded-full bg-slate-100">
                  <div className="h-1.5 rounded-full bg-sky-500" style={{ width: `${(row.count / maxBranch) * 100}%` }} />
                </div>
              </div>
            ))}
            {!data?.branches.length && !query.isLoading ? <p className="text-sm text-slate-500">Филиалов нет</p> : null}
          </div>
        </Card>
      </div>

      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">Сотрудники ({focusDate || "—"})</h2>
          <Input
            className="h-8 w-56"
            placeholder="Поиск ФИО / филиал…"
            value={staffQ}
            onChange={(e) => setStaffQ(e.target.value)}
          />
        </div>
        <ul className="mt-3 max-h-[28rem] divide-y overflow-y-auto">
          {staff.map((row) => {
            const href = focusDate ? dayMarksHref(row.id, focusDate) : null;
            return (
              <li key={row.id} className="flex items-center gap-3 py-2">
                <TerminalPhoto punchId={row.punch_id} name={row.name} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{row.name}</div>
                  <div className="truncate text-xs text-slate-500">
                    {row.branch || "—"} · {roleText(row.role)} · {STATUS_LABEL[row.status] ?? row.status}
                    {row.first_in_at ? ` · ${timeLabel(row.first_in_at, tz)}` : ""}
                  </div>
                </div>
                {row.has_photo ? <Camera className="size-4 text-[var(--salec-color-status-success)]" /> : null}
                {href ? (
                  <Link href={href} className="text-xs text-sky-700 hover:underline">
                    Отметки
                  </Link>
                ) : null}
              </li>
            );
          })}
          {!staff.length && !query.isLoading ? <li className="py-3 text-sm text-slate-500">Сотрудников нет</li> : null}
        </ul>
      </Card>

      <div className="grid gap-3 xl:grid-cols-2">
        <Card className="p-4">
          <h2 className="text-sm font-semibold">Последние отметки</h2>
          <ul className="mt-3 divide-y">
            {(data?.activity ?? []).map((row) => (
              <li key={row.id} className="flex items-center gap-3 py-2">
                <TerminalPhoto punchId={row.has_terminal_photo ? row.id : null} name={row.name} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{row.name}</div>
                  <div className="truncate text-xs text-slate-500">
                    {row.direction === "IN" ? "Приход" : "Уход"}
                    {row.branch ? ` · ${row.branch}` : ""}
                    {row.has_terminal_photo ? " · снимок" : " · без снимка"}
                  </div>
                </div>
                <span className="text-xs tabular-nums text-slate-500">{timeLabel(row.at, tz)}</span>
                {row.direction === "IN" ? (
                  <LogIn className="size-4 text-[var(--salec-color-status-success)]" />
                ) : (
                  <LogOut className="size-4 text-amber-700" />
                )}
              </li>
            ))}
            {!data?.activity.length && !query.isLoading ? <li className="py-3 text-sm text-slate-500">Отметок нет</li> : null}
          </ul>
        </Card>

        <Card className="p-4">
          <h2 className="text-sm font-semibold">Ближайшие отсутствия</h2>
          <ul className="mt-3 divide-y">
            {(data?.absences ?? []).map((row) => (
              <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <span className="font-medium">{row.name}</span>
                <span className="text-slate-500">{ABSENCE_LABEL[row.type] ?? row.type}</span>
                <span className="tabular-nums text-slate-500">
                  {row.from} — {row.to}
                </span>
              </li>
            ))}
            {!data?.absences.length && !query.isLoading ? (
              <li className="py-3 text-sm text-slate-500">На неделю вперёд заявок нет</li>
            ) : null}
          </ul>
        </Card>
      </div>
    </div>
  );
}
