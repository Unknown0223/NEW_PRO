"use client";

import { useRouter } from "next/navigation";
import {
  Eye,
  LayoutGrid,
  MonitorSmartphone,
  Pencil,
  Shield,
  Smartphone,
  Tags,
  Truck,
  UserRound,
  Users,
  Warehouse
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { AgentIconButton } from "@/components/staff/agent-workspace-template-ui";
import { StaffFaceAvatar } from "@/components/staff/staff-face-avatar";
import { formatMaxSessionsLabel } from "@/lib/max-sessions";
import type { WorkSlotListItem } from "@/lib/work-slots-types";
import { StaffRequireFaceLoginToggle } from "@/components/staff/staff-require-face-login-toggle";
import {
  formatSlotDate,
  formatSlotBranches,
  slotTypeLabel,
  slotWorkplaceConfigTabs,
  type SlotWorkplaceConfigTabId,
  type WorkSlotsColumnId
} from "./work-slots-utils";
import { WorkSlotLoginLockControl } from "./work-slot-login-lock-control";
import { SlotBadge } from "./slot-badge";
import { WorkSlotsTerritoryOverflowCell } from "./work-slots-territory-overflow-cell";

/** Ustun qiymati — Agents/Expeditors jadval uslubida. */
export function renderWorkSlotDataCell(
  slot: WorkSlotListItem,
  colId: string,
  opts: {
    resolveTerritoryLabel?: (raw: string) => string;
    onOpenDetail?: (id: number) => void;
    onOpenSessions?: (slot: WorkSlotListItem) => void;
    onToggleRequireFaceLogin?: (slot: WorkSlotListItem, next: boolean) => void;
    onLoginUnlocked?: (slot: WorkSlotListItem) => void;
    faceToggleBusy?: boolean;
    canToggleFace?: boolean;
    tenantSlug?: string;
    branchLookup?: Map<string, string>;
  } = {}
) {
  const id = colId as WorkSlotsColumnId;
  const resolve = opts.resolveTerritoryLabel;
  switch (id) {
    case "code":
      return (
        <button
          type="button"
          className="text-left hover:opacity-80"
          title="Подробнее"
          onClick={() => opts.onOpenDetail?.(slot.id)}
        >
          <SlotBadge code={slot.slot_code} />
        </button>
      );
    case "label":
      return <span className="block max-w-[12rem] truncate">{slot.label ?? "—"}</span>;
    case "employee":
      return slot.active_user_name && slot.active_user_id ? (
        <div className="flex min-w-0 items-center gap-2.5">
          {opts.tenantSlug ? (
            <StaffFaceAvatar
              tenantSlug={opts.tenantSlug}
              userId={slot.active_user_face_user_id ?? slot.active_user_id}
              initials={slot.active_user_name
                .split(/\s+/)
                .filter(Boolean)
                .slice(0, 2)
                .map((p) => p[0] ?? "")
                .join("")}
              alt={slot.active_user_name}
              size="sm"
              hasPhoto={slot.active_user_has_face_reference === true}
            />
          ) : null}
          <div className="min-w-0">
            <div className="truncate font-medium text-slate-800">{slot.active_user_name}</div>
            {slot.active_since ? (
              <div className="text-[10px] text-muted-foreground">{formatSlotDate(slot.active_since)}</div>
            ) : null}
          </div>
        </div>
      ) : (
        <span className="italic text-muted-foreground">Пусто</span>
      );
    case "login_lock":
      if (!opts.tenantSlug || !slot.active_user_id) {
        return <span className="text-muted-foreground">—</span>;
      }
      return (
        <WorkSlotLoginLockControl
          key={`${slot.active_user_id}-${slot.active_user_login_locked}-${slot.active_user_locked_until ?? ""}`}
          tenantSlug={opts.tenantSlug}
          userId={slot.active_user_id}
          loginLocked={slot.active_user_login_locked === true}
          lockedUntil={slot.active_user_locked_until}
          onUnlocked={() => opts.onLoginUnlocked?.(slot)}
        />
      );
    case "territory_zone":
      return <WorkSlotsTerritoryOverflowCell raw={slot.active_territory_zone} resolve={resolve} />;
    case "territory_oblast":
      return <WorkSlotsTerritoryOverflowCell raw={slot.active_territory_oblast} resolve={resolve} />;
    case "territory_city":
      return <WorkSlotsTerritoryOverflowCell raw={slot.active_territory_city} resolve={resolve} />;
    case "warehouse":
      return (
        <span className="block max-w-[10rem] truncate">{slot.active_warehouse_name ?? "—"}</span>
      );
    case "cash_desk":
      return (
        <span className="block max-w-[10rem] truncate">{slot.active_cash_desk_names ?? "—"}</span>
      );
    case "active_sessions": {
      if (!slot.active_user_id) return <span className="text-muted-foreground">—</span>;
      const n = slot.active_user_active_session_count ?? 0;
      return (
        <button
          type="button"
          className="tabular-nums text-[var(--salec-color-status-success)] hover:underline"
          title="Активные сессии"
          onClick={() => opts.onOpenSessions?.(slot)}
        >
          {n}
        </button>
      );
    }
    case "max_sessions": {
      if (!slot.active_user_id) return <span className="text-muted-foreground">—</span>;
      return (
        <button
          type="button"
          className="tabular-nums text-slate-800 hover:underline"
          title="Лимит сессий"
          onClick={() => opts.onOpenSessions?.(slot)}
        >
          {formatMaxSessionsLabel(slot.active_user_max_sessions)}
        </button>
      );
    }
    case "require_face_login": {
      if (!slot.active_user_id) return <span className="text-muted-foreground">—</span>;
      return (
        <StaffRequireFaceLoginToggle
          checked={slot.active_user_require_face_login === true}
          disabled={!opts.canToggleFace || opts.faceToggleBusy}
          warnNoReference={
            slot.active_user_require_face_login === true &&
            slot.active_user_has_face_reference !== true
          }
          onChange={(next) => opts.onToggleRequireFaceLogin?.(slot, next)}
        />
      );
    }
    case "branch":
      return <span className="text-slate-700">{formatSlotBranches(slot, opts.branchLookup)}</span>;
    case "role":
      return <span className="text-slate-600">{slotTypeLabel(slot.slot_type)}</span>;
    case "status":
      return slot.is_active ? (
        <Badge variant="outline" className="border-[color-mix(in_srgb,var(--salec-color-status-success)_35%,white)] bg-[var(--salec-color-soft-success)] text-[10px] text-[var(--salec-color-soft-on-success)]">
          Активно
        </Badge>
      ) : (
        <Badge variant="secondary" className="text-[10px]">
          Неактивно
        </Badge>
      );
    default:
      return "—";
  }
}

const SECTION_ICON: Record<
  SlotWorkplaceConfigTabId,
  typeof LayoutGrid
> = {
  main: LayoutGrid,
  prices: Tags,
  limits: Shield,
  mobile: Smartphone,
  expeditor: Truck,
  skladchik: Warehouse,
  team: Users
};

type RowActionsProps = {
  slot: WorkSlotListItem;
  /** Konfiguratsiya bo‘limini ochish (main / prices / limits / mobile / …) */
  onOpenSection: (section: SlotWorkplaceConfigTabId) => void;
  onEdit: () => void;
  onAssign: () => void;
  onOpenSessions?: () => void;
};

/**
 * Har konfiguratsiya bo‘limi — alohida ikon (tabli modal yo‘q).
 */
export function WorkSlotRowActions({ slot, onOpenSection, onEdit, onAssign, onOpenSessions }: RowActionsProps) {
  const router = useRouter();
  const sections = slotWorkplaceConfigTabs(slot.slot_type);

  return (
    <div className="flex items-center justify-end gap-0.5">
      {sections.map((s) => {
        const Icon = SECTION_ICON[s.id] ?? LayoutGrid;
        return (
          <AgentIconButton key={s.id} title={s.label} onClick={() => onOpenSection(s.id)}>
            <Icon
              className={
                s.id === "mobile"
                  ? "h-4 w-4 text-[var(--salec-color-action-primary)]"
                  : s.id === "limits"
                    ? "h-4 w-4 text-slate-600"
                    : s.id === "prices"
                      ? "h-4 w-4 text-amber-600"
                      : "h-4 w-4"
              }
            />
          </AgentIconButton>
        );
      })}
      {slot.active_user_id && onOpenSessions ? (
        <AgentIconButton title="Активные сессии" onClick={onOpenSessions}>
          <MonitorSmartphone className="h-4 w-4 text-[var(--salec-color-status-success)]" />
        </AgentIconButton>
      ) : null}
      <AgentIconButton
        title="Подробнее / история"
        onClick={() => router.push(`/work-slots/${slot.id}`)}
      >
        <Eye className="h-4 w-4" />
      </AgentIconButton>
      <AgentIconButton title="Редактировать" onClick={onEdit}>
        <Pencil className="h-4 w-4 text-amber-600" />
      </AgentIconButton>
      <AgentIconButton title="Сменить сотрудника" onClick={onAssign}>
        <UserRound className="h-4 w-4" />
      </AgentIconButton>
    </div>
  );
}
