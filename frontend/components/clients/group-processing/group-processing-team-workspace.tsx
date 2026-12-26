"use client";

import { GROUP_PROCESSING_IDS_STORAGE_KEY, goToClientsKeepingSelection } from "@/components/clients/group-processing/group-processing-actions";
import { GpMasterApplyButton } from "@/components/clients/group-processing/group-processing-apply-btn";
import {
  GpTeamUnmarkedBanner,
  GpTeamUnmarkedConfirmDialog
} from "@/components/clients/group-processing/group-processing-team-unmarked";
import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { useAuthStore } from "@/lib/auth-store";
import { patchClientsBulkItems } from "@/lib/client-bulk-patch";
import { buildTeamSlotPatches, type TeamSlotPatch } from "@/lib/group-processing-team-diff.pure";
import {
  findUnmarkedTeamIssues,
  unmarkedCellKey,
  type UnmarkedTeamIssue
} from "@/lib/group-processing-team-validation.pure";
import {
  DUPLICATE_DIRECTION_HINT,
  directionCardTitle,
  duplicateDirectionKeys,
  slotHasDuplicateDirection,
  sortSlotsByDirectionForDisplay
} from "@/lib/client-direction-slots.pure";
import type { ClientRow } from "@/lib/client-types";
import { getUserFacingError } from "@/lib/error-utils";
import { orderAgentFilterOption, orderExpeditorFilterOption } from "@/lib/order-picker-labels";
import { STALE } from "@/lib/query-stale";
import { cn } from "@/lib/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Save, Trash2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";

const MAX_TEAMS = 100;
const VISIT_DAYS = [
  { k: 1, l: "Пн", weekend: false },
  { k: 2, l: "Вт", weekend: false },
  { k: 3, l: "Ср", weekend: false },
  { k: 4, l: "Чт", weekend: false },
  { k: 5, l: "Пт", weekend: false },
  { k: 6, l: "Сб", weekend: true },
  { k: 7, l: "Вс", weekend: true }
] as const;

type ShowField =
  | "phone"
  | "inn"
  | "address"
  | "category"
  | "city"
  | "zone"
  | "client_code"
  | "legal_name";

const SHOW_OPTIONS: { value: ShowField; label: string }[] = [
  { value: "phone", label: "Телефон" },
  { value: "inn", label: "ИНН" },
  { value: "address", label: "Адрес" },
  { value: "category", label: "Категория" },
  { value: "city", label: "Город" },
  { value: "zone", label: "Зона" },
  { value: "client_code", label: "Код" },
  { value: "legal_name", label: "Юр. название" }
];

const SHOW_STORAGE_KEY = "salec:gp-show:team";

type TeamSlot = {
  /** DB slot raqami (yangi ustunda yo'q) */
  slotNo?: number;
  agentId: string;
  expeditorUserId: string;
  weekdays: number[];
  /** Agent savdo yo‘nalishi — ustun sarlavhasi / dublikat */
  directionLabel?: string;
  /** Faol ro‘yxatda yo‘q (nofaol / VACANT) agent uchun ko‘rsatish */
  agentOrphanLabel?: string;
  expeditorOrphanLabel?: string;
};

type ClientsResponse = {
  data: ClientRow[];
  total: number;
  page: number;
  limit: number;
};

function emptySlot(): TeamSlot {
  return { agentId: "", expeditorUserId: "", weekdays: [] };
}

/** Bir klientda bir agent faqat bitta yo‘nalishda bo‘lishi mumkin. */
function findDuplicateAgentDirections(slots: TeamSlot[]): { agentId: string; indices: number[] } | null {
  const map = new Map<string, number[]>();
  slots.forEach((s, i) => {
    if (!s.agentId) return;
    const list = map.get(s.agentId) ?? [];
    list.push(i);
    map.set(s.agentId, list);
  });
  for (const [agentId, indices] of map) {
    if (indices.length > 1) return { agentId, indices };
  }
  return null;
}

function agentUsedOnOtherDirection(slots: TeamSlot[], teamIdx: number, agentId: string): boolean {
  if (!agentId) return false;
  return slots.some((s, i) => i !== teamIdx && s.agentId === agentId);
}

function slotsFromClient(c: ClientRow): TeamSlot[] {
  const list = Array.isArray(c.agent_assignments) ? [...c.agent_assignments].sort((a, b) => a.slot - b.slot) : [];
  const rows: TeamSlot[] = [];
  for (const a of list) {
    const wd = Array.isArray(a.visit_weekdays) ? a.visit_weekdays.filter((x) => x >= 1 && x <= 7) : [];
    if (a.agent_id == null && a.expeditor_user_id == null) continue;
    const agentLabel = (a.agent_name ?? a.agent_code ?? "").trim();
    const expeditorLabel = (a.expeditor_name ?? "").trim();
    const directionLabel = (a.agent_trade_direction ?? "").trim();
    rows.push({
      slotNo: a.slot,
      agentId: a.agent_id != null ? String(a.agent_id) : "",
      expeditorUserId: a.expeditor_user_id != null ? String(a.expeditor_user_id) : "",
      weekdays: wd,
      directionLabel: directionLabel || undefined,
      agentOrphanLabel: agentLabel || undefined,
      expeditorOrphanLabel: expeditorLabel || undefined
    });
  }
  if (rows.length === 0 && c.agent_id != null) {
    rows.push({
      agentId: String(c.agent_id),
      expeditorUserId: "",
      weekdays: [],
      agentOrphanLabel: (c.agent_name ?? "").trim() || undefined
    });
  }
  if (!rows.length) return [emptySlot()];
  const sorted = sortSlotsByDirectionForDisplay(
    rows.map((s) => ({
      agentId: s.agentId,
      directionKey: s.directionLabel ?? "",
      directionLabel: s.directionLabel ?? ""
    }))
  );
  return sorted.map((d) => rows[d.originalIndex]!);
}

function showValue(c: ClientRow, field: ShowField): string {
  const v = c[field];
  if (v == null || String(v).trim() === "") return "—";
  return String(v);
}

function parseIds(raw: string | null): number[] {
  if (!raw?.trim()) return [];
  return [
    ...new Set(
      raw
        .split(/[, ]+/)
        .map((s) => Number.parseInt(s.trim(), 10))
        .filter((n) => Number.isFinite(n) && n > 0)
    )
  ].slice(0, 500);
}

function loadStoredIds(): number[] {
  try {
    const raw = sessionStorage.getItem(GROUP_PROCESSING_IDS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((x) => Number(x))
      .filter((n) => Number.isFinite(n) && n > 0)
      .slice(0, 500);
  } catch {
    return [];
  }
}

export function GroupProcessingTeamWorkspace() {
  const tenantSlug = useAuthStore((s) => s.tenantSlug);
  const router = useRouter();
  const searchParams = useSearchParams();
  const qc = useQueryClient();

  const seedIds = useMemo(() => {
    const fromQ = parseIds(searchParams.get("ids"));
    if (fromQ.length) return fromQ;
    return loadStoredIds();
  }, [searchParams]);

  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<number>>(() => new Set(seedIds));
  const [teamCount, setTeamCount] = useState(1);
  const [draftByClient, setDraftByClient] = useState<Record<number, TeamSlot[]>>({});
  const [origByClient, setOrigByClient] = useState<Record<number, TeamSlot[]>>({});
  const [failures, setFailures] = useState<string[]>([]);
  const [master, setMaster] = useState<TeamSlot[]>(() => [emptySlot()]);
  const [showField, setShowField] = useState<ShowField>(() => {
    try {
      const v = localStorage.getItem(SHOW_STORAGE_KEY) as ShowField | null;
      if (v && SHOW_OPTIONS.some((o) => o.value === v)) return v;
    } catch {
      /* ignore */
    }
    return "phone";
  });
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const clientsQ = useQuery({
    queryKey: ["clients", "gp-team", tenantSlug, seedIds.join(","), search],
    enabled: Boolean(tenantSlug),
    staleTime: STALE.list,
    queryFn: async () => {
      if (seedIds.length > 0) {
        const params = new URLSearchParams({ page: "1", limit: String(Math.min(500, seedIds.length)) });
        params.set("client_ids", seedIds.join(","));
        if (search.trim()) params.set("search", search.trim());
        const { data } = await api.get<ClientsResponse>(`/api/${tenantSlug}/clients?${params}`);
        const byId = new Map(data.data.map((c) => [c.id, c]));
        const ordered = seedIds.map((id) => byId.get(id)).filter(Boolean) as ClientRow[];
        return { data: ordered, total: ordered.length };
      }
      const params = new URLSearchParams({ page: "1", limit: "50" });
      if (search.trim()) params.set("search", search.trim());
      const { data } = await api.get<ClientsResponse>(`/api/${tenantSlug}/clients?${params}`);
      return { data: data.data, total: data.total };
    }
  });

  const rows = clientsQ.data?.data ?? [];

  useEffect(() => {
    if (!rows.length) return;
    setOrigByClient((prev) => {
      const next = { ...prev };
      for (const c of rows) if (!next[c.id]) next[c.id] = slotsFromClient(c);
      return next;
    });
    setDraftByClient((prev) => {
      const next = { ...prev };
      let maxTeams = teamCount;
      for (const c of rows) {
        if (!next[c.id]) {
          const slots = slotsFromClient(c);
          next[c.id] = slots;
          maxTeams = Math.max(maxTeams, slots.length);
        }
      }
      if (maxTeams > teamCount) {
        setTeamCount(maxTeams);
        setMaster((m) => {
          const copy = [...m];
          while (copy.length < maxTeams) copy.push(emptySlot());
          return copy;
        });
      }
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- faqat yangi qatorlar kelganda init
  }, [rows]);

  useEffect(() => {
    try {
      localStorage.setItem(SHOW_STORAGE_KEY, showField);
    } catch {
      /* ignore */
    }
  }, [showField]);

  const agentsQ = useQuery({
    queryKey: ["agents", tenantSlug, "gp-team", "active"],
    enabled: Boolean(tenantSlug),
    staleTime: STALE.list,
    queryFn: async () => {
      const { data } = await api.get<{
        data: Array<{
          id: number;
          name?: string;
          fio?: string;
          login: string;
          is_active?: boolean;
          trade_direction?: string | null;
        }>;
      }>(`/api/${tenantSlug}/agents?picker=1`);
      return (data.data ?? [])
        .filter((u) => u.is_active !== false)
        .map((u) => ({
          id: u.id,
          name: (u.name ?? u.fio ?? "").trim() || u.login,
          login: u.login,
          trade_direction: (u.trade_direction ?? "").trim() || null
        }));
    }
  });

  const expeditorsQ = useQuery({
    queryKey: ["expeditors", tenantSlug, "gp-team", "active"],
    enabled: Boolean(tenantSlug),
    staleTime: STALE.list,
    queryFn: async () => {
      const { data } = await api.get<{
        data: Array<{ id: number; name?: string; fio?: string; login: string; is_active?: boolean }>;
      }>(`/api/${tenantSlug}/expeditors?picker=1&for_new_work=1`);
      return (data.data ?? [])
        .filter((u) => u.is_active !== false)
        .map((u) => ({
          id: u.id,
          name: (u.name ?? u.fio ?? "").trim() || u.login,
          login: u.login
        }));
    }
  });

  const agentOpts = useMemo(
    () => (agentsQ.data ?? []).map((u) => orderAgentFilterOption(u)),
    [agentsQ.data]
  );
  const agentDirectionById = useMemo(() => {
    const m = new Map<string, string>();
    for (const u of agentsQ.data ?? []) {
      if (u.trade_direction) m.set(String(u.id), u.trade_direction);
    }
    return m;
  }, [agentsQ.data]);

  const resolveSlotDirection = useCallback(
    (s: TeamSlot): string => {
      if (s.agentId) {
        return agentDirectionById.get(s.agentId) ?? s.directionLabel ?? "";
      }
      return s.directionLabel ?? "";
    },
    [agentDirectionById]
  );

  const columnDirectionTitles = useMemo(() => {
    const titles: string[] = [];
    for (let i = 0; i < teamCount; i++) {
      const labels: string[] = [];
      const m = master[i];
      if (m) {
        const d = resolveSlotDirection(m);
        if (d) labels.push(d);
      }
      for (const c of rows) {
        const slots = draftByClient[c.id];
        const s = slots?.[i];
        if (!s) continue;
        const d = resolveSlotDirection(s);
        if (d) labels.push(d);
      }
      const counts = new Map<string, number>();
      for (const l of labels) counts.set(l, (counts.get(l) ?? 0) + 1);
      let best = "";
      let bestN = 0;
      for (const [l, n] of counts) {
        if (n > bestN) {
          best = l;
          bestN = n;
        }
      }
      titles.push(best);
    }
    return titles;
  }, [teamCount, master, rows, draftByClient, resolveSlotDirection]);
  const expeditorOpts = useMemo(
    () =>
      (expeditorsQ.data ?? []).map((u) =>
        orderExpeditorFilterOption({ id: u.id, fio: u.name, login: u.login })
      ),
    [expeditorsQ.data]
  );
  const activeAgentIds = useMemo(
    () => new Set((agentsQ.data ?? []).map((u) => String(u.id))),
    [agentsQ.data]
  );
  const activeExpeditorIds = useMemo(
    () => new Set((expeditorsQ.data ?? []).map((u) => String(u.id))),
    [expeditorsQ.data]
  );

  const ensureClientSlots = useCallback(
    (clientId: number): TeamSlot[] => {
      const cur = draftByClient[clientId] ?? [emptySlot()];
      const next = [...cur];
      while (next.length < teamCount) next.push(emptySlot());
      return next.slice(0, teamCount);
    },
    [draftByClient, teamCount]
  );

  const patchClientSlot = (clientId: number, teamIdx: number, patch: Partial<TeamSlot>) => {
    setDraftByClient((prev) => {
      const slots = [...(prev[clientId] ?? [emptySlot()])];
      while (slots.length < teamCount) slots.push(emptySlot());
      const nextSlot = { ...slots[teamIdx]!, ...patch };
      if (patch.agentId !== undefined && patch.agentId !== "") {
        if (agentUsedOnOtherDirection(slots, teamIdx, patch.agentId)) {
          setStatusMsg(
            `Клиент #${clientId}: этот агент уже привязан в другом направлении. Одно направление = один агент.`
          );
          return prev;
        }
      }
      if (patch.agentId !== undefined) {
        nextSlot.directionLabel = patch.agentId
          ? agentDirectionById.get(patch.agentId) ?? ""
          : "";
      }
      slots[teamIdx] = nextSlot;
      return { ...prev, [clientId]: slots };
    });
  };

  const patchMaster = (teamIdx: number, patch: Partial<TeamSlot>) => {
    setMaster((prev) => {
      const next = [...prev];
      while (next.length < teamCount) next.push(emptySlot());
      const nextSlot = { ...next[teamIdx]!, ...patch };
      if (patch.agentId !== undefined) {
        nextSlot.directionLabel = patch.agentId
          ? agentDirectionById.get(patch.agentId) ?? ""
          : "";
      }
      next[teamIdx] = nextSlot;
      return next;
    });
  };

  /** Faqat ekranda yuklangan (asl holati ma'lum) klientlar. */
  const targetIds = (): number[] => {
    const loaded = rows.map((r) => r.id);
    return selectedIds.size ? loaded.filter((id) => selectedIds.has(id)) : loaded;
  };

  type TeamApplyField = "agentId" | "expeditorUserId" | "weekdays";
  const ALL_TEAM_FIELDS: TeamApplyField[] = ["agentId", "expeditorUserId", "weekdays"];

  const applyMasterToSelected = (opts?: { teamIdx?: number; fields?: TeamApplyField[] }) => {
    const teamIndices =
      opts?.teamIdx != null ? [opts.teamIdx] : Array.from({ length: teamCount }, (_, i) => i);
    const keys = opts?.fields ?? ALL_TEAM_FIELDS;
    const targets = targetIds();
    let applied = 0;
    let skipped = 0;
    const nextDraft: Record<number, TeamSlot[]> = { ...draftByClient };
    for (const id of targets) {
      const slots = [...(nextDraft[id] ?? [emptySlot()])];
      while (slots.length < teamCount) slots.push(emptySlot());
      let changed = false;
      for (const teamIdx of teamIndices) {
        const m = master[teamIdx] ?? emptySlot();
        if (keys.includes("agentId") && m.agentId && agentUsedOnOtherDirection(slots, teamIdx, m.agentId)) {
          skipped += 1;
          continue;
        }
        const cur = slots[teamIdx] ?? emptySlot();
        const nextSlot: TeamSlot = { ...cur };
        if (keys.includes("agentId")) {
          nextSlot.agentId = m.agentId;
          nextSlot.agentOrphanLabel = undefined;
        }
        if (keys.includes("expeditorUserId")) {
          nextSlot.expeditorUserId = m.expeditorUserId;
          nextSlot.expeditorOrphanLabel = undefined;
        }
        if (keys.includes("weekdays")) {
          nextSlot.weekdays = [...m.weekdays];
        }
        slots[teamIdx] = nextSlot;
        changed = true;
      }
      if (changed) {
        nextDraft[id] = slots;
        applied += 1;
      }
    }
    setDraftByClient(nextDraft);
    setStatusMsg(
      skipped > 0
        ? `Применено к ${applied} клиентам, пропущено: ${skipped} (агент уже в другом направлении). Нужно сохранить.`
        : `Применено к ${applied} клиентам (нужно сохранить)`
    );
  };

  const addTeam = () => {
    if (teamCount >= MAX_TEAMS) return;
    const n = teamCount + 1;
    setTeamCount(n);
    setMaster((m) => [...m, emptySlot()]);
    setDraftByClient((prev) => {
      const next: Record<number, TeamSlot[]> = {};
      for (const [id, slots] of Object.entries(prev)) {
        next[Number(id)] = [...slots, emptySlot()];
      }
      return next;
    });
  };

  const removeLastTeam = () => {
    if (teamCount <= 1) return;
    const lastIdx = teamCount - 1;
    const affected = targetIds().filter((id) => {
      const s = draftByClient[id]?.[lastIdx];
      return Boolean(s && (s.agentId || s.expeditorUserId));
    }).length;
    if (
      affected > 0 &&
      !window.confirm(`Направление ${teamCount} будет снято у ${affected} клиентов после сохранения. Продолжить?`)
    ) {
      return;
    }
    const n = teamCount - 1;
    setTeamCount(n);
    setMaster((m) => m.slice(0, n));
    setDraftByClient((prev) => {
      const next: Record<number, TeamSlot[]> = {};
      for (const [id, slots] of Object.entries(prev)) {
        next[Number(id)] = slots.slice(0, n);
      }
      return next;
    });
  };

  const toggleSelectAll = (on: boolean) => {
    if (on) setSelectedIds(new Set(rows.map((r) => r.id)));
    else setSelectedIds(new Set());
  };

  const toggleRow = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const savingRef = useRef(false);
  const [unmarkedIssues, setUnmarkedIssues] = useState<UnmarkedTeamIssue[]>([]);
  const [unmarkedCells, setUnmarkedCells] = useState<Set<string>>(new Set());
  const [unmarkedWarned, setUnmarkedWarned] = useState(false);
  const [confirmUnmarkedOpen, setConfirmUnmarkedOpen] = useState(false);

  const clearUnmarkedState = () => {
    setUnmarkedIssues([]);
    setUnmarkedCells(new Set());
    setUnmarkedWarned(false);
    setConfirmUnmarkedOpen(false);
  };

  const runSave = () => {
    if (savingRef.current) return;
    savingRef.current = true;
    saveMut.mutate(undefined, {
      onSettled: () => {
        savingRef.current = false;
      }
    });
  };

  const handleSaveClick = () => {
    if (savingRef.current) return;
    const targets = targetIds();
    const rowById = new Map(rows.map((r) => [r.id, r]));
    const { issues, cellKeys } = findUnmarkedTeamIssues({
      clients: targets.map((id) => ({
        id,
        name: rowById.get(id)?.name ?? `Клиент #${id}`,
        slots: ensureClientSlots(id)
      })),
      teamCount,
      directionTitle: (idx) => directionCardTitle(columnDirectionTitles[idx], idx + 1)
    });
    if (issues.length === 0) {
      clearUnmarkedState();
      runSave();
      return;
    }
    setUnmarkedIssues(issues);
    setUnmarkedCells(cellKeys);
    if (!unmarkedWarned) {
      setUnmarkedWarned(true);
      return;
    }
    setConfirmUnmarkedOpen(true);
  };

  const saveMut = useMutation({
    mutationFn: async () => {
      if (!tenantSlug) throw new Error("Организация не выбрана");
      if (agentsQ.isLoading || expeditorsQ.isLoading) {
        throw new Error("Список агентов загружается — подождите немного");
      }
      const nameById = new Map(rows.map((r) => [r.id, r.name]));
      const label = (id: number) => `${nameById.get(id) ?? "Клиент"} (#${id})`;
      const failed: string[] = [];
      const items: Array<{
        client_id: number;
        patch: { agent_assignments: TeamSlotPatch[]; agent_assignments_merge: true };
      }> = [];

      for (const id of targetIds()) {
        const allSlots = ensureClientSlots(id);
        const patches = buildTeamSlotPatches(origByClient[id] ?? [], allSlots);
        if (patches.length === 0) continue;
        if (findDuplicateAgentDirections(allSlots)) {
          failed.push(`${label(id)}: один агент в нескольких направлениях (допускается только одно)`);
          continue;
        }
        items.push({ client_id: id, patch: { agent_assignments: patches, agent_assignments_merge: true } });
      }

      if (items.length === 0) return { ok: 0, changed: 0, failed, savedIds: [] as number[] };

      const res = await patchClientsBulkItems(tenantSlug, items);
      const failedIds = new Set(res.failed.map((f) => f.id));
      for (const f of res.failed) failed.push(`${label(f.id)}: ${f.error}`);
      const savedIds = items.map((i) => i.client_id).filter((id) => !failedIds.has(id));
      return { ok: res.updated, changed: items.length, failed, savedIds };
    },
    onSuccess: (res) => {
      void qc.invalidateQueries({ queryKey: ["clients"] });
      if (res.failed.length === 0) {
        goToClientsKeepingSelection(router.push, tenantSlug, seedIds);
        return;
      }
      setOrigByClient((prev) => {
        const next = { ...prev };
        for (const id of res.savedIds) next[id] = ensureClientSlots(id);
        return next;
      });
      setFailures(res.failed);
      setStatusMsg(`Сохранено: ${res.ok} из ${res.changed}. Не сохранено: ${res.failed.length} — список ниже.`);
    },
    onError: (e) => {
      setFailures([]);
      setStatusMsg(`Ошибки: ${getUserFacingError(e, "Ошибка при сохранении")}`);
    }
  });

  const selectClass =
    "h-8 w-full min-w-[8.5rem] max-w-[11rem] rounded border border-slate-300 bg-white px-1.5 text-[12px] text-slate-800";

  const renderWeekdays = (weekdays: number[], onToggle: (day: number) => void) => (
    <div className="flex flex-nowrap items-center gap-x-1 gap-y-0.5">
      {VISIT_DAYS.map((d) => {
        const on = weekdays.includes(d.k);
        return (
          <label
            key={d.k}
            className={cn(
              "inline-flex cursor-pointer items-center gap-0.5 whitespace-nowrap text-[11px]",
              d.weekend && "text-red-600"
            )}
          >
            <input
              type="checkbox"
              className="size-3.5 accent-blue-600"
              checked={on}
              onChange={() => onToggle(d.k)}
            />
            {d.l}
          </label>
        );
      })}
    </div>
  );

  /** Bitta yo‘nalish = 3 ta yonma-yon ustun: Агент | Доставщик | Визиты */
  const renderDirectionCells = (
    slots: TeamSlot[],
    onChange: (teamIdx: number, patch: Partial<TeamSlot>) => void,
    opts?: { master?: boolean; clientId?: number }
  ) => {
    const dirRefs = slots.map((s) => {
      const label = resolveSlotDirection(s);
      return { agentId: s.agentId, directionKey: label, directionLabel: label };
    });
    const dupKeys = duplicateDirectionKeys(dirRefs);
    return Array.from({ length: teamCount }, (_, teamIdx) => {
      const s = slots[teamIdx] ?? emptySlot();
      const dirRef = dirRefs[teamIdx] ?? {
        agentId: "",
        directionKey: "",
        directionLabel: ""
      };
      const warn = !opts?.master && slotHasDuplicateDirection(dirRef, dupKeys);
      const border = teamIdx === 0 ? "border-l-2 border-l-slate-300" : "border-l border-l-slate-200";
      const warnCell = warn
        ? "bg-amber-50 ring-1 ring-inset ring-amber-300 dark:bg-amber-950/40"
        : "";
      const cid = opts?.clientId;
      const errCell = "bg-red-50 ring-2 ring-inset ring-red-400 dark:bg-red-950/40";
      const agentErr = cid != null && unmarkedCells.has(unmarkedCellKey(cid, teamIdx, "agent")) ? errCell : "";
      const expErr = cid != null && unmarkedCells.has(unmarkedCellKey(cid, teamIdx, "expeditor")) ? errCell : "";
      const wdErr = cid != null && unmarkedCells.has(unmarkedCellKey(cid, teamIdx, "weekdays")) ? errCell : "";
      const toggleDay = (day: number) => {
        const set = new Set(s.weekdays);
        if (set.has(day)) set.delete(day);
        else set.add(day);
        onChange(teamIdx, { weekdays: [...set].sort((a, b) => a - b) });
      };
      const takenAgents = new Set(
        slots.map((x, i) => (i !== teamIdx && x.agentId ? x.agentId : "")).filter(Boolean)
      );
      return (
        <Fragment key={teamIdx}>
          <td
            className={cn("px-2 py-2 align-middle", border, warnCell, agentErr)}
            title={warn ? DUPLICATE_DIRECTION_HINT : agentErr ? "Не выбран агент" : undefined}
          >
            <select
              className={selectClass}
              value={s.agentId}
              onChange={(e) => onChange(teamIdx, { agentId: e.target.value, agentOrphanLabel: undefined })}
              aria-label={`${directionCardTitle(columnDirectionTitles[teamIdx], teamIdx + 1)}: агент`}
            >
              <option value="">—</option>
              {s.agentId && !activeAgentIds.has(s.agentId) ? (
                <option value={s.agentId}>
                  {(s.agentOrphanLabel || `Агент #${s.agentId}`) + " (неактивен)"}
                </option>
              ) : null}
              {agentOpts.map((o) => {
                const taken = !opts?.master && takenAgents.has(o.value) && o.value !== s.agentId;
                return (
                  <option key={o.value} value={o.value} disabled={taken}>
                    {taken ? `${o.label} (в другом направлении)` : o.label}
                  </option>
                );
              })}
            </select>
            {opts?.master ? (
              <GpMasterApplyButton
                onClick={() => applyMasterToSelected({ teamIdx, fields: ["agentId"] })}
              />
            ) : null}
          </td>
          <td
            className={cn("border-l border-slate-100 px-2 py-2 align-middle", warnCell, expErr)}
            title={warn ? DUPLICATE_DIRECTION_HINT : expErr ? "Не выбран доставщик" : undefined}
          >
            <select
              className={selectClass}
              value={s.expeditorUserId}
              onChange={(e) =>
                onChange(teamIdx, { expeditorUserId: e.target.value, expeditorOrphanLabel: undefined })
              }
              aria-label={`${directionCardTitle(columnDirectionTitles[teamIdx], teamIdx + 1)}: доставщик`}
            >
              <option value="">—</option>
              {s.expeditorUserId && !activeExpeditorIds.has(s.expeditorUserId) ? (
                <option value={s.expeditorUserId}>
                  {(s.expeditorOrphanLabel || `Доставщик #${s.expeditorUserId}`) + " (неактивен)"}
                </option>
              ) : null}
              {expeditorOpts.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            {opts?.master ? (
              <GpMasterApplyButton
                onClick={() => applyMasterToSelected({ teamIdx, fields: ["expeditorUserId"] })}
              />
            ) : null}
          </td>
          <td
            className={cn("border-l border-slate-100 px-2 py-2 align-middle", warnCell, wdErr)}
            title={warn ? DUPLICATE_DIRECTION_HINT : wdErr ? "Не выбраны дни визита" : undefined}
          >
            {renderWeekdays(s.weekdays, toggleDay)}
            {opts?.master ? (
              <GpMasterApplyButton
                onClick={() => applyMasterToSelected({ teamIdx, fields: ["weekdays"] })}
              />
            ) : null}
          </td>
        </Fragment>
      );
    });
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 p-3 md:p-4">
      <PageHeader
        headingId="client-group-processing-team-title"
        className="border-0 pb-0"
        title="Прикрепление и открепление агентов к клиентам"
        description={
          <>
            Количество клиентов: <b>{rows.length}</b>
            {selectedIds.size ? (
              <>
                {" "}
                · выбрано: <b>{selectedIds.size}</b>
              </>
            ) : null}
            <span className="mt-0.5 block text-xs">
              Правило: в каждом направлении у клиента только <b>один</b> агент; тот же агент не
              повторяется в другом направлении.
            </span>
          </>
        }
        meta={
          statusMsg ? (
            <p
              className={cn(
                "text-sm",
                /Ошибки:|Не сохранено/.test(statusMsg)
                  ? "text-[var(--salec-color-status-warning)]"
                  : "text-[var(--salec-color-status-success)]"
              )}
            >
              {statusMsg}
            </p>
          ) : null
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => goToClientsKeepingSelection(router.push, tenantSlug, seedIds)}
            >
              Вернуться обратно
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={saveMut.isPending || !rows.length}
              onClick={handleSaveClick}
            >
              <Save className="mr-1.5 size-3.5" />
              {saveMut.isPending ? "Сохранение… не закрывайте страницу" : "Сохранить"}
            </Button>
          </div>
        }
      />

      <GpTeamUnmarkedBanner issues={unmarkedIssues} onDismiss={clearUnmarkedState} />

      {failures.length > 0 ? (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm dark:bg-amber-950/40">
          <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
            <b>Не сохранено ({failures.length}). Остальные изменения сохранены.</b>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => goToClientsKeepingSelection(router.push, tenantSlug, seedIds)}
            >
              К списку клиентов
            </Button>
          </div>
          <ul className="max-h-48 list-disc overflow-auto pl-5">
            {failures.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-border bg-card p-3">
        <div className="min-w-[12rem] flex-1">
          <label className="mb-1 block text-xs text-muted-foreground">Поиск</label>
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Имя, телефон…"
            className="h-9"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-muted-foreground">Показать (3-я колонка)</label>
          <select
            className="flex h-9 rounded-md border border-input bg-background px-2 text-sm"
            value={showField}
            onChange={(e) => setShowField(e.target.value as ShowField)}
          >
            {SHOW_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={() => toggleSelectAll(true)}>
          Выбрать всех
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => toggleSelectAll(false)}>
          Снять выбор
        </Button>
        <Button type="button" variant="secondary" size="sm" onClick={addTeam}>
          <Plus className="mr-1 size-3.5" />
          Добавить направление
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={teamCount <= 1}
          onClick={removeLastTeam}
          title="Удалить последнее направление"
        >
          <Trash2 className="size-3.5" />
        </Button>
      </div>

      <div className="min-h-0 flex-1 overflow-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        {clientsQ.isLoading ? (
          <p className="p-4 text-sm text-muted-foreground">Загрузка…</p>
        ) : !rows.length ? (
          <div className="space-y-2 p-6 text-sm text-muted-foreground">
            <p>Нет клиентов. Сначала выберите клиентов в списке или откройте обработку с ids.</p>
            <Button type="button" variant="outline" size="sm" onClick={() => goToClientsKeepingSelection(router.push, tenantSlug, seedIds)}>
              К списку клиентов
            </Button>
          </div>
        ) : (
          <table className="w-full min-w-[1100px] border-collapse text-left text-[13px]">
            <thead className="sticky top-0 z-10 bg-slate-50">
              <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                <th rowSpan={2} className="w-10 px-2 py-2 align-middle">
                  <input
                    type="checkbox"
                    className="size-3.5 accent-blue-600"
                    checked={rows.length > 0 && rows.every((r) => selectedIds.has(r.id))}
                    onChange={(e) => toggleSelectAll(e.target.checked)}
                  />
                </th>
                <th rowSpan={2} className="w-16 px-2 py-2 align-middle">
                  ID
                </th>
                <th rowSpan={2} className="min-w-[10rem] px-2 py-2 align-middle">
                  Клиент
                </th>
                <th rowSpan={2} className="min-w-[8rem] px-2 py-2 align-middle">
                  Показать
                  <div className="mt-0.5 text-[10px] font-normal normal-case text-slate-400">
                    {SHOW_OPTIONS.find((o) => o.value === showField)?.label}
                  </div>
                </th>
                {Array.from({ length: teamCount }, (_, i) => (
                  <th
                    key={i}
                    colSpan={3}
                    className={cn(
                      "px-2 py-2 text-center",
                      i === 0 ? "border-l-2 border-l-slate-300" : "border-l border-l-slate-200",
                      i % 2 === 0 ? "bg-sky-50/80" : "bg-violet-50/70"
                    )}
                  >
                    {directionCardTitle(columnDirectionTitles[i], i + 1)}
                  </th>
                ))}
              </tr>
              <tr className="border-b border-slate-200 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                {Array.from({ length: teamCount }, (_, i) => (
                  <Fragment key={i}>
                    <th
                      className={cn(
                        "px-2 py-1.5 font-medium normal-case",
                        i === 0 ? "border-l-2 border-l-slate-300" : "border-l border-l-slate-200",
                        i % 2 === 0 ? "bg-sky-50/50" : "bg-violet-50/40"
                      )}
                    >
                      Выберите агента
                    </th>
                    <th
                      className={cn(
                        "border-l border-slate-100 px-2 py-1.5 font-medium normal-case",
                        i % 2 === 0 ? "bg-sky-50/50" : "bg-violet-50/40"
                      )}
                    >
                      Доставщик
                    </th>
                    <th
                      className={cn(
                        "border-l border-slate-100 px-2 py-1.5 font-medium normal-case",
                        i % 2 === 0 ? "bg-sky-50/50" : "bg-violet-50/40"
                      )}
                    >
                      Настройте визиты
                    </th>
                  </Fragment>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-slate-300 bg-[var(--salec-color-soft-success)]/60">
                <td className="px-2 py-2" colSpan={4}>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-semibold text-[var(--salec-color-soft-on-success)]">
                      Общая строка (для выбранных)
                    </span>
                    <GpMasterApplyButton all onClick={() => applyMasterToSelected()} />
                  </div>
                </td>
                {renderDirectionCells(master, patchMaster, { master: true })}
              </tr>
              {rows.map((c, idx) => {
                const slots = ensureClientSlots(c.id);
                return (
                  <tr
                    key={c.id}
                    className={cn(
                      "border-b border-slate-100",
                      idx % 2 === 1 ? "bg-slate-50/80" : "bg-white",
                      selectedIds.has(c.id) && "bg-amber-50/70"
                    )}
                  >
                    <td className="px-2 py-2 align-middle">
                      <input
                        type="checkbox"
                        className="size-3.5 accent-blue-600"
                        checked={selectedIds.has(c.id)}
                        onChange={() => toggleRow(c.id)}
                      />
                    </td>
                    <td className="px-2 py-2 align-middle font-mono text-[12px] text-slate-600">{c.id}</td>
                    <td className="px-2 py-2 align-middle font-medium text-slate-800">{c.name}</td>
                    <td className="px-2 py-2 align-middle text-slate-600">{showValue(c, showField)}</td>
                    {renderDirectionCells(
                      slots,
                      (teamIdx, patch) => patchClientSlot(c.id, teamIdx, patch),
                      { clientId: c.id }
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <GpTeamUnmarkedConfirmDialog
        open={confirmUnmarkedOpen}
        issues={unmarkedIssues}
        pending={saveMut.isPending}
        onCancel={() => setConfirmUnmarkedOpen(false)}
        onConfirm={() => {
          clearUnmarkedState();
          runSave();
        }}
      />
    </div>
  );
}
