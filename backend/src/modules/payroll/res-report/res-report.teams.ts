import { branchMatchKey } from "../../tenant-settings/branch-display.pure";
import { effectiveGrid, ymKey } from "../payroll.grid-month.pure";
import { parseItemAmounts, parseKpiAmounts } from "../payroll.item-amounts.pure";
import type { DailyAttendanceResult } from "./res-report.attendance";
import {
  EMPTY_GRID,
  fullNameOf,
  matchResPayrollItemIds,
  resolveRegionForBranch
} from "./res-report.data.helpers";
import { fallbackResSalaryGrid, startedInsideReportMonth } from "./res-report.fallback.pure";
import type { MonthRange, ResRawBundle } from "./res-report.queries";
import type {
  ResAgentRow,
  ResExpeditorInfo,
  ResManualOverrides,
  ResSalaryGrid,
  ResTeamBlock
} from "./res-report.types";

const EMPTY_MANUAL: ResManualOverrides = {
  nollash: null,
  obshiy: null,
  dopBonus: null,
  uchrBonus: null
};

export type TeamBuildContext = {
  bundle: ResRawBundle;
  year: number;
  month: number;
  range: MonthRange;
  includeVacant: boolean;
  userById: Map<number, ResRawBundle["users"][number]>;
  slotById: Map<number, ResRawBundle["slots"][number]>;
  holderBySlot: Map<number, number>;
  slotByUser: Map<number, number>;
  groupNameById: Map<number, string>;
  groupsForAgent: (uid: number | null, sid: number | null) => number[];
  whToBranch: Map<number, string>;
  regionLookup: Map<string, string>;
  canonBranch: (...raws: Array<string | null | undefined>) => string;
  codeOfUser: (
    u: { id: number; code: string | null } | undefined,
    slotCode?: string | null
  ) => string;
  attendanceMap: Map<number, DailyAttendanceResult>;
  relevantUsers: ResRawBundle["users"];
  /** Berilsa, faqat shu oyda joyga chiqqan hodim qoladi. Avvalgi oyda boshlanganlar tushadi. */
  slotStartedAt?: Map<number, Date>;
};

/** Xodimlar, `WorkSlot`lar, jamoalar (СВР + ТП), oklad setkasi va ekspeditorlarni yig'ish. */
export function buildResTeams(ctx: TeamBuildContext): ResTeamBlock[] {
  const {
    bundle,
    year,
    month,
    range,
    includeVacant,
    userById,
    slotById,
    holderBySlot,
    slotByUser
  } = ctx;
  const startedThisMonth = (user: { id: number; hired_at?: Date | null } | null | undefined): boolean => {
    if (!ctx.slotStartedAt || !user) return !ctx.slotStartedAt;
    const at = ctx.slotStartedAt.get(user.id) ?? user.hired_at ?? null;
    return startedInsideReportMonth(at, range);
  };

  // Approved plan targets (`work_slot_id` va `user_id` → groupId → cost)
  const planByUser = new Map<number, Map<number, number>>();
  const planBySlot = new Map<number, Map<number, number>>();
  const addPlan = (map: Map<number, Map<number, number>>, id: number, gid: number, val: number) => {
    let m = map.get(id);
    if (!m) {
      m = new Map();
      map.set(id, m);
    }
    m.set(gid, (m.get(gid) ?? 0) + val);
  };
  for (const p of bundle.plans) {
    for (const t of p.targets) {
      const cost = Number(t.cost ?? 0);
      if (t.work_slot_id) addPlan(planBySlot, t.work_slot_id, p.kpi_group_id, cost);
      else if (t.user_id) addPlan(planByUser, t.user_id, p.kpi_group_id, cost);
    }
  }

  // Oklad setkasi va qo'lda kiritilgan ustamalar
  const itemIds = matchResPayrollItemIds(bundle.payrollItems);
  const roleMap = new Map(bundle.roleConfigs.map((r) => [r.role, r]));
  const empMap = new Map(bundle.empConfigs.map((e) => [e.user_id, e]));
  const ym = ymKey(year, month);

  const resolveGrid = (uid: number | null, role: string, kpiIds: number[]): ResSalaryGrid => {
    const rc = roleMap.get(role);
    const ec = uid ? empMap.get(uid) : undefined;
    const snap = effectiveGrid(bundle.gridSnaps, ym, role, uid ?? 0);
    const parts: Record<string, number> = {
      ...parseItemAmounts(rc?.item_amounts),
      ...parseItemAmounts(ec?.item_amounts),
      ...(snap?.item_amounts ?? {})
    };
    const kpiAmts: Record<string, number> = {
      ...parseKpiAmounts(rc?.item_amounts),
      ...parseKpiAmounts(ec?.item_amounts),
      ...parseKpiAmounts(snap?.raw)
    };
    const fix =
      snap?.base_amount ??
      (ec?.base_amount != null ? Number(ec.base_amount) : rc ? Number(rc.base_amount) : 0);
    const part = (id: number | null) => (id ? (parts[String(id)] ?? 0) : 0);
    const kpiLen = kpiIds.length;
    const kpi = Array.from({ length: kpiLen }, (_, i) => {
      const gid = kpiIds[i];
      if (gid && kpiAmts[String(gid)] != null) return kpiAmts[String(gid)]!;
      return part(itemIds.kpiByIndex.get(i) ?? null);
    });
    return fallbackResSalaryGrid(
      {
        fix,
        road: part(itemIds.road),
        nollash: part(itemIds.nollash),
        kpi,
        totalKpi: part(itemIds.total)
      },
      role,
      kpiLen
    );
  };

  const manualByUser = new Map<number, ResManualOverrides>();
  for (const rec of bundle.payrollRecords) {
    const m: ResManualOverrides = { ...EMPTY_MANUAL };
    for (const ln of rec.lines) {
      const v = Number(ln.amount ?? 0);
      if (ln.item_id === itemIds.nollash && (ln.source === "manual" || ln.is_manual_override))
        m.nollash = (m.nollash ?? 0) + v;
      if (ln.item_id === itemIds.total && (ln.source === "manual" || ln.is_manual_override))
        m.obshiy = (m.obshiy ?? 0) + v;
      if (ln.item_id === itemIds.dop) m.dopBonus = (m.dopBonus ?? 0) + v;
      if (ln.item_id === itemIds.uchr) m.uchrBonus = (m.uchrBonus ?? 0) + v;
    }
    manualByUser.set(rec.user_id, m);
  }

  const okbMap = new Map(bundle.okbRows.map((r) => [r.agent_id, Number(r.cnt)]));
  const expByAgent = new Map<number, number[]>();
  for (const a of bundle.clientAssigns) {
    if (!a.agent_id || !a.expeditor_user_id) continue;
    const arr = expByAgent.get(a.agent_id) ?? [];
    if (!arr.includes(a.expeditor_user_id)) arr.push(a.expeditor_user_id);
    expByAgent.set(a.agent_id, arr);
  }

  const buildExpInfo = (eid: number): ResExpeditorInfo | null => {
    const eu = userById.get(eid);
    if (!eu || !eu.is_active || !startedThisMonth(eu)) return null;
    const g = resolveGrid(eid, "expeditor", []);
    return {
      userId: eid,
      name: fullNameOf(eu),
      workedDays: ctx.attendanceMap.get(eid)?.worked ?? 0,
      fix: g.fix,
      road: g.road,
      plan: g.totalKpi || g.kpi[0] || 0
    };
  };

  const agentSlots = bundle.slots.filter((s) => s.slot_type === "agent" && s.is_active);
  const svrSlots = bundle.slots.filter((s) => s.slot_type === "supervisor" && s.is_active);
  const assignedSlotIds = new Set<number>();
  const assignedUserIds = new Set<number>();
  const teams: ResTeamBlock[] = [];

  const makeAgentRow = (
    slot: (typeof agentSlots)[number] | null,
    user: ResRawBundle["users"][number] | null
  ): ResAgentRow | null => {
    if (!slot && !user) return null;
    const isVacant = !user;
    if (ctx.slotStartedAt && isVacant) return null;
    if (user && !startedThisMonth(user)) return null;
    if (isVacant && !includeVacant) return null;
    const sid = slot?.id ?? null;
    const uid = user?.id ?? null;
    const branch = ctx.canonBranch(
      slot?.branch_code,
      slot?.warehouse_id ? ctx.whToBranch.get(slot.warehouse_id) : null,
      user?.branch,
      user?.warehouse_id ? ctx.whToBranch.get(user.warehouse_id) : null
    );
    const gids = ctx.groupsForAgent(uid, sid).filter((gid) => ctx.groupNameById.has(gid));
    const kpiNames = gids.map((gid) => ctx.groupNameById.get(gid) ?? "");
    const kpiPlans = gids.map(
      (gid) =>
        (sid ? planBySlot.get(sid)?.get(gid) : undefined) ??
        (uid ? planByUser.get(uid)?.get(gid) : undefined) ??
        0
    );
    const att = uid ? ctx.attendanceMap.get(uid) : undefined;
    const isDismissed = Boolean(
      user && (!user.is_active || (user.dismissed_at && user.dismissed_at < range.to))
    );
    return {
      slotId: sid,
      userId: uid,
      code: ctx.codeOfUser(user ?? undefined, slot?.slot_code),
      fullName: isVacant
        ? `Vakant${slot?.label ? ` (${slot.label})` : ""}`
        : `${fullNameOf(user!)}${isDismissed ? " (ишдан бушади)" : ""}`,
      branch,
      isVacant,
      isDismissed,
      dailyAttendance: att?.daily ?? new Array<number | null>(31).fill(null),
      workedDays: att?.worked ?? 0,
      grid: uid ? resolveGrid(uid, "agent", gids) : { ...EMPTY_GRID, kpi: [] },
      kpiNames,
      kpiPlans,
      okb: uid ? (okbMap.get(uid) ?? 0) : 0,
      manual: uid ? (manualByUser.get(uid) ?? { ...EMPTY_MANUAL }) : { ...EMPTY_MANUAL },
      expeditor: null
    };
  };

  const attachExpeditors = (agents: ResAgentRow[], branch: string) => {
    const ids = new Set<number>();
    for (const a of agents)
      if (a.userId) for (const eid of expByAgent.get(a.userId) ?? []) ids.add(eid);
    if (ids.size === 0) {
      const bk = branchMatchKey(branch);
      for (const u of ctx.relevantUsers) {
        if (
          u.is_active &&
          u.role === "expeditor" &&
          branchMatchKey(ctx.canonBranch(u.branch)) === bk
        )
          ids.add(u.id);
      }
    }
    const list = [...ids].map(buildExpInfo).filter((x): x is ResExpeditorInfo => x !== null);
    list.sort((a, b) => a.name.localeCompare(b.name, "ru"));
    for (let i = 0; i < Math.min(list.length, agents.length); i++) agents[i]!.expeditor = list[i]!;
  };

  const finalizeTeam = (
    key: string,
    branch: string,
    svrSlot: (typeof svrSlots)[number] | null,
    svrUser: ResRawBundle["users"][number] | null,
    agents: ResAgentRow[]
  ) => {
    if (agents.length === 0 && !svrUser) return;
    attachExpeditors(agents, branch);
    const maxKpi = agents.reduce((m, a) => Math.max(m, a.kpiNames.length), 0);
    const kpiLabels = new Array<string>(maxKpi).fill("");
    for (const a of agents) {
      for (let i = 0; i < maxKpi; i++)
        if (!kpiLabels[i] && a.kpiNames[i]) kpiLabels[i] = a.kpiNames[i]!;
    }
    const svrGids = ctx
      .groupsForAgent(svrUser?.id ?? null, svrSlot?.id ?? null)
      .filter((gid) => ctx.groupNameById.has(gid));
    const att = svrUser ? ctx.attendanceMap.get(svrUser.id) : undefined;
    teams.push({
      key,
      branch,
      region: resolveRegionForBranch(branch, ctx.regionLookup),
      label: `${branch}${svrUser ? ` — ${fullNameOf(svrUser)}` : ""}`,
      kpiLabels,
      agents,
      supervisor: {
        slotId: svrSlot?.id ?? null,
        userId: svrUser?.id ?? null,
        code: ctx.codeOfUser(svrUser ?? undefined, svrSlot?.slot_code),
        fullName: svrUser ? fullNameOf(svrUser) : `Vakant СВР (${branch})`,
        branch,
        dailyAttendance: att?.daily ?? new Array<number | null>(31).fill(null),
        workedDays: att?.worked ?? 0,
        grid: svrUser ? resolveGrid(svrUser.id, "supervisor", svrGids) : { ...EMPTY_GRID, kpi: [] },
        manual: svrUser
          ? (manualByUser.get(svrUser.id) ?? { ...EMPTY_MANUAL })
          : { ...EMPTY_MANUAL }
      }
    });
  };

  const activeUsers = ctx.relevantUsers.filter((u) => u.is_active);
  const seenSvrUsers = new Set<number>();
  const activeUser = (uid?: number) => {
    const u = uid ? userById.get(uid) : undefined;
    return u && u.is_active ? u : null;
  };
  const activeSlotOf = (uid: number) => {
    const s = slotByUser.has(uid) ? slotById.get(slotByUser.get(uid)!) : undefined;
    return s && s.is_active ? s : null;
  };
  for (const ss of svrSlots) {
    const holder = activeUser(holderBySlot.get(ss.id));
    const su = holder && startedThisMonth(holder) ? holder : null;
    if (su) seenSvrUsers.add(su.id);
    const branch = ctx.canonBranch(ss.branch_code, holder?.branch);
    const children = agentSlots.filter(
      (as) =>
        ss.supervisee_agent_slot_ids.includes(as.id) ||
        (holder && as.supervisor_user_id === holder.id)
    );
    const agents: ResAgentRow[] = [];
    for (const cs of children) {
      if (assignedSlotIds.has(cs.id)) continue;
      assignedSlotIds.add(cs.id);
      const au = activeUser(holderBySlot.get(cs.id));
      if (au) assignedUserIds.add(au.id);
      const r = makeAgentRow(cs, au);
      if (r) agents.push(r);
    }
    if (holder) {
      for (const u of activeUsers) {
        if (u.role !== "agent" || u.supervisor_user_id !== holder.id || assignedUserIds.has(u.id))
          continue;
        assignedUserIds.add(u.id);
        const r = makeAgentRow(activeSlotOf(u.id), u);
        if (r) agents.push(r);
      }
    }
    finalizeTeam(`svr-slot-${ss.id}`, branch, ss, su, agents);
  }

  for (const su of activeUsers.filter(
    (u) => u.role === "supervisor" && !seenSvrUsers.has(u.id) && startedThisMonth(u)
  )) {
    const branch = ctx.canonBranch(su.branch);
    const agents: ResAgentRow[] = [];
    for (const u of activeUsers) {
      if (u.role !== "agent" || u.supervisor_user_id !== su.id || assignedUserIds.has(u.id))
        continue;
      assignedUserIds.add(u.id);
      const r = makeAgentRow(activeSlotOf(u.id), u);
      if (r) agents.push(r);
    }
    if (agents.length > 0) finalizeTeam(`svr-user-${su.id}`, branch, null, su, agents);
  }

  const looseByBranch = new Map<string, ResAgentRow[]>();
  const pushLoose = (row: ResAgentRow | null) => {
    if (!row) return;
    const arr = looseByBranch.get(row.branch) ?? [];
    arr.push(row);
    looseByBranch.set(row.branch, arr);
  };
  for (const cs of agentSlots) {
    if (assignedSlotIds.has(cs.id)) continue;
    const au = activeUser(holderBySlot.get(cs.id));
    if (au) assignedUserIds.add(au.id);
    pushLoose(makeAgentRow(cs, au));
  }
  for (const u of activeUsers) {
    if (u.role !== "agent" || assignedUserIds.has(u.id)) continue;
    pushLoose(makeAgentRow(null, u));
  }
  for (const [br, agents] of looseByBranch)
    finalizeTeam(`loose-${branchMatchKey(br)}`, br, null, null, agents);

  teams.sort(
    (a, b) => a.branch.localeCompare(b.branch, "ru") || a.label.localeCompare(b.label, "ru")
  );
  return teams;
}
