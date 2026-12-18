import { prisma } from "../../../config/database";
import { daysInMonth, listCalendarWorkingDays, tenantMonthRangeUtc, ymdInTimeZone } from "../../../lib/workday-calendar";
import { ORDER_TYPE_LABELS } from "../../orders/order-status";
import { branchLabelLookup, branchMatchKey, branchVisibleName } from "../../tenant-settings/branch-display.pure";
import {
  paymentMethodsFromUnknown,
  priceTypeEntriesFromUnknown,
  resolvePaymentMethodRefToLabel,
  resolvePriceTypeKeyToLabel
} from "../../tenant-settings/finance-refs";
import { branchesFromUnknown, territoryNodesFromUnknown } from "../../tenant-settings/tenant-settings.refs";
import { asRecord } from "../../tenant-settings/tenant-settings.shared";
import { branchCashDeskIds } from "../../tenant-settings/tenant-settings.types";
import { loadTenantPayrollEnv, type PayrollUserSnapshot } from "../payroll.inputs";
import { loadMonthlyDailyAttendance } from "./res-report.attendance";
import {
  DEFAULT_FALLBACK_CATEGORIES,
  DEFAULT_FALLBACK_PRICE_TYPES,
  buildBranchRegionLookup,
  buildPlanBlocks,
  detectCashPaymentLabel,
  markFirstActiveClientOrders,
  resolveRowKpiGroup
} from "./res-report.data.helpers";
import { fetchResRawBundle } from "./res-report.queries";
import { isValidYmd, resolveDefaultReportDate, resolveResMonthSheetName } from "./res-report.settings.pure";
import { buildResTeams } from "./res-report.teams";
import type {
  ResCashDeskPaymentRow,
  ResDebtRow,
  ResGenerateOptions,
  ResKpiMatrixRow,
  ResProgramPaymentRow,
  ResReportData,
  ResSalesRow
} from "./res-report.types";

/** Tenantning joriy (yoki berilgan) oyi uchun to'liq «РЕС» hisobot ma'lumotlarini DB dan yig'ish. */
export async function loadResReportData(tenantId: number, opts: ResGenerateOptions = {}): Promise<ResReportData> {
  const now = new Date();
  const [tenant, env] = await Promise.all([
    prisma.tenant.findUnique({ where: { id: tenantId }, select: { id: true, name: true, slug: true } }),
    loadTenantPayrollEnv(tenantId)
  ]);
  if (!tenant) throw new Error("NOT_FOUND");

  const reportDateYmd = isValidYmd(opts.reportDateYmd)
    ? opts.reportDateYmd
    : resolveDefaultReportDate(now, env.timeZone, "prev_workday");
  const [rY, rM] = reportDateYmd.split("-").map(Number);
  const year = opts.year ?? rY!;
  const month = opts.month ?? rM!;
  const range = tenantMonthRangeUtc(year, month, env.timeZone);
  const totalDays = daysInMonth(year, month);
  const monthPrefix = `${year}-${String(month).padStart(2, "0")}`;
  const effectiveReportYmd = reportDateYmd.startsWith(monthPrefix)
    ? reportDateYmd
    : `${monthPrefix}-${String(totalDays).padStart(2, "0")}`;

  const refs = asRecord(asRecord(env.settings).references);
  const branchDtos = branchesFromUnknown(refs.branches).filter((b) => b.active !== false);
  const territoryNodes = territoryNodesFromUnknown(refs.territory_nodes);
  const pmEntries = paymentMethodsFromUnknown(refs.payment_method_entries);
  const ptEntries = priceTypeEntriesFromUnknown(refs.price_type_entries);
  const brLookup = branchLabelLookup(branchDtos);
  const regionLookup = buildBranchRegionLookup(branchDtos, territoryNodes);

  const whToBranch = new Map<number, string>();
  const deskToBranch = new Map<number, string>();
  for (const b of branchDtos) {
    for (const wid of b.warehouse_ids ?? []) if (wid > 0 && !whToBranch.has(wid)) whToBranch.set(wid, b.name);
    for (const cid of branchCashDeskIds(b)) if (cid > 0 && !deskToBranch.has(cid)) deskToBranch.set(cid, b.name);
  }
  const canonBranch = (...raws: Array<string | null | undefined>): string => {
    for (const r of raws) {
      const hit = branchVisibleName(r, brLookup);
      if (hit) return hit;
    }
    return "Без филиала";
  };

  const bundle = await fetchResRawBundle(tenantId, year, month, range);
  const userById = new Map(bundle.users.map((u) => [u.id, u]));
  const slotById = new Map(bundle.slots.map((s) => [s.id, s]));
  const codeOfUser = (u: { id: number; code: string | null } | undefined, slotCode?: string | null): string =>
    (slotCode && slotCode.trim()) || (u?.code && u.code.trim()) || (u ? `U${u.id}` : "");

  const holderBySlot = new Map<number, number>();
  const sortedLinks = [...bundle.slotLinks].sort(
    (a, b) => Number(a.ended_at != null) - Number(b.ended_at != null) || b.started_at.getTime() - a.started_at.getTime()
  );
  for (const l of sortedLinks) if (!holderBySlot.has(l.slot_id)) holderBySlot.set(l.slot_id, l.user_id);
  const slotByUser = new Map<number, number>();
  for (const [sid, uid] of holderBySlot) if (!slotByUser.has(uid)) slotByUser.set(uid, sid);

  const groupOrder = new Map(bundle.kpiGroups.map((g, i) => [g.id, i]));
  const groupNameById = new Map(bundle.kpiGroups.map((g) => [g.id, g.name.trim()]));
  const sortGids = (arr: number[]) => arr.sort((a, b) => (groupOrder.get(a) ?? 9e9) - (groupOrder.get(b) ?? 9e9));
  const prodGroups = new Map<number, number[]>();
  for (const l of bundle.kpiGroupProducts) {
    if (!groupNameById.has(l.kpi_group_id)) continue;
    const arr = prodGroups.get(l.product_id) ?? [];
    arr.push(l.kpi_group_id);
    prodGroups.set(l.product_id, arr);
  }
  for (const arr of prodGroups.values()) sortGids(arr);

  const userGroups = new Map<number, number[]>();
  const slotGroups = new Map<number, number[]>();
  for (const l of bundle.kpiGroupAgents) {
    if (!groupNameById.has(l.kpi_group_id)) continue;
    if (l.user_id) {
      const a = userGroups.get(l.user_id) ?? [];
      if (!a.includes(l.kpi_group_id)) a.push(l.kpi_group_id);
      userGroups.set(l.user_id, a);
    }
    if (l.work_slot_id) {
      const a = slotGroups.get(l.work_slot_id) ?? [];
      if (!a.includes(l.kpi_group_id)) a.push(l.kpi_group_id);
      slotGroups.set(l.work_slot_id, a);
    }
  }
  const groupsForAgent = (uid: number | null, sid: number | null): number[] =>
    sortGids([...new Set<number>([...(sid ? slotGroups.get(sid) ?? [] : []), ...(uid ? userGroups.get(uid) ?? [] : [])])]);

  const relevantUsers = bundle.users.filter((u) => u.is_active);
  const snapshots: PayrollUserSnapshot[] = relevantUsers.map((u) => ({
    id: u.id, role: u.role, position: u.position, branch: u.branch,
    trade_direction_id: u.trade_direction_id, is_active: u.is_active, hired_at: u.hired_at, dismissed_at: u.dismissed_at
  }));
  const attendanceMap = await loadMonthlyDailyAttendance(tenantId, snapshots, year, month, env, effectiveReportYmd);

  const teams = buildResTeams({
    bundle, year, month, range, includeVacant: opts.includeVacantSlots ?? true,
    userById, slotById, holderBySlot, slotByUser, groupNameById, groupsForAgent,
    whToBranch, regionLookup, canonBranch, codeOfUser, attendanceMap, relevantUsers
  });

  const branchGroups = new Map<string, Set<number>>();
  for (const t of teams) {
    const bk = branchMatchKey(t.branch);
    const set = branchGroups.get(bk) ?? new Set<number>();
    for (const a of t.agents) for (const gid of groupsForAgent(a.userId, a.slotId)) set.add(gid);
    branchGroups.set(bk, set);
  }

  const resolvePtLabel = (pt: string | null, pm: string | null, isConsignment: boolean): string => {
    const resolved = resolvePriceTypeKeyToLabel(pt, ptEntries) || resolvePaymentMethodRefToLabel(pm, pmEntries) || "";
    return resolved || (isConsignment ? "Консигнация" : "Naxt");
  };

  const salesRows: ResSalesRow[] = [];
  for (const r of bundle.deliveredOrdersRaw) {
    const ag = r.agent_id ? userById.get(r.agent_id) : undefined;
    const sid = r.work_slot_id ?? (r.agent_id ? slotByUser.get(r.agent_id) ?? null : null);
    const sl = sid ? slotById.get(sid) : undefined;
    const branch = canonBranch(r.warehouse_id ? whToBranch.get(r.warehouse_id) : null, sl?.branch_code, ag?.branch);
    salesRows.push({
      branch,
      dateYmd: ymdInTimeZone(r.delivered_at, env.timeZone),
      orderType: ORDER_TYPE_LABELS[r.order_type as keyof typeof ORDER_TYPE_LABELS] ?? r.order_type,
      clientCode: r.client_code?.trim() || String(r.client_id),
      agentCode: codeOfUser(ag, sl?.slot_code),
      category: r.category_name?.trim() || "Прочее",
      productCode: r.product_sku.trim(),
      priceType: resolvePtLabel(r.price_type, r.payment_method_ref, r.is_consignment),
      amount: Math.abs(Number(r.total ?? 0)),
      kpiGroup: resolveRowKpiGroup({
        agentGroupIds: groupsForAgent(r.agent_id, sid),
        productGroupIds: prodGroups.get(r.product_id) ?? [],
        groupNameById,
        branchFallbackGroupIds: [...(branchGroups.get(branchMatchKey(branch)) ?? [])]
      }),
      isFirstActiveClientOrder: false
    });
  }
  for (const sr of bundle.orphanReturnsRaw) {
    const dt = sr.accepted_at ?? sr.created_at;
    const aid = sr.order?.agent_id ?? sr.client?.agent_id ?? null;
    const sid = sr.order?.work_slot_id ?? (aid ? slotByUser.get(aid) ?? null : null);
    const ag = aid ? userById.get(aid) : undefined;
    const sl = sid ? slotById.get(sid) : undefined;
    const branch = canonBranch(whToBranch.get(sr.warehouse_id), sl?.branch_code, ag?.branch);
    const refund = Math.abs(Number(sr.refund_amount ?? 0));
    const totalQty = sr.lines.reduce((s, l) => s + Math.abs(Number(l.paid_qty ?? l.qty ?? 0)), 0) || 1;
    for (const ln of sr.lines) {
      const amt = refund * (Math.abs(Number(ln.paid_qty ?? ln.qty ?? 0)) / totalQty);
      if (amt <= 0) continue;
      salesRows.push({
        branch,
        dateYmd: ymdInTimeZone(dt, env.timeZone),
        orderType: sr.order_id ? "Возврат с полки по заказу" : "Возврат с полки",
        clientCode: sr.client?.client_code?.trim() || String(sr.client?.id ?? ""),
        agentCode: codeOfUser(ag, sl?.slot_code),
        category: ln.product.category?.name?.trim() || "Прочее",
        productCode: ln.product.sku.trim(),
        priceType: resolvePtLabel(sr.order?.price_type ?? null, sr.order?.payment_method_ref ?? null, false),
        amount: amt,
        kpiGroup: resolveRowKpiGroup({
          agentGroupIds: groupsForAgent(aid, sid),
          productGroupIds: prodGroups.get(ln.product_id) ?? [],
          groupNameById
        }),
        isFirstActiveClientOrder: false
      });
    }
  }
  markFirstActiveClientOrders(salesRows);

  const programPayments: ResProgramPaymentRow[] = [];
  const cashDeskPayments: ResCashDeskPaymentRow[] = [];
  for (const p of bundle.paymentsRaw) {
    const ymd = ymdInTimeZone(p.paid_at ?? p.created_at, env.timeZone);
    const aid = p.ledger_agent_id ?? p.order?.agent_id ?? p.client?.agent_id ?? null;
    const ag = aid ? userById.get(aid) : undefined;
    const sl = aid && slotByUser.has(aid) ? slotById.get(slotByUser.get(aid)!) : undefined;
    const whId = p.order?.warehouse_id ?? p.client?.warehouse_id ?? ag?.warehouse_id ?? null;
    const branch = canonBranch(
      p.cash_desk_id ? deskToBranch.get(p.cash_desk_id) : null,
      whId ? whToBranch.get(whId) : null,
      sl?.branch_code,
      ag?.branch,
      p.client?.region
    );
    const amount = Number(p.amount ?? 0);
    programPayments.push({ branch, agentCode: codeOfUser(ag, sl?.slot_code), amount, dateYmd: ymd });
    if (p.cash_desk_id != null && p.workflow_status !== "pending_confirmation") {
      cashDeskPayments.push({
        paymentType: resolvePaymentMethodRefToLabel(p.payment_type, pmEntries) || p.payment_type || "Naxt",
        branch, dateYmd: ymd, amount
      });
    }
  }

  const debtRows: ResDebtRow[] = bundle.debtRowsRaw
    .filter((d) => d.agent_id != null)
    .map((d) => {
      const ag = userById.get(d.agent_id!);
      const sl = slotByUser.has(d.agent_id!) ? slotById.get(slotByUser.get(d.agent_id!)!) : undefined;
      return {
        agentCode: codeOfUser(ag, sl?.slot_code),
        balance: Number(d.bal ?? 0),
        branch: canonBranch(sl?.branch_code, ag?.branch, ag?.warehouse_id ? whToBranch.get(ag.warehouse_id) : null)
      };
    })
    .sort((a, b) => a.branch.localeCompare(b.branch, "ru") || a.agentCode.localeCompare(b.agentCode, "ru"));

  const branchSet = new Set<string>(branchDtos.map((b) => b.name));
  for (const x of [...teams, ...salesRows, ...programPayments]) {
    if (x.branch && x.branch !== "Без филиала") branchSet.add(x.branch);
  }
  const branches = [...branchSet].sort((a, b) => a.localeCompare(b, "ru"));
  const catSet = new Set<string>(salesRows.map((s) => s.category).filter(Boolean));
  const categories = catSet.size ? [...catSet].sort((a, b) => a.localeCompare(b, "ru")) : [...DEFAULT_FALLBACK_CATEGORIES];
  const ptSet = new Set<string>(salesRows.map((s) => s.priceType).filter(Boolean));
  const priceTypes = ptSet.size ? [...ptSet].sort((a, b) => a.localeCompare(b, "ru")) : [...DEFAULT_FALLBACK_PRICE_TYPES];

  const matrixBranches = branches.length ? branches : ["Umumiy"];
  const kpiMatrix: ResKpiMatrixRow[] = bundle.products.map((p) => {
    const pGids = prodGroups.get(p.id) ?? [];
    const kpiByBranch: Record<string, string> = {};
    for (const br of matrixBranches) {
      const bSet = branchGroups.get(branchMatchKey(br));
      const hit = bSet ? pGids.find((g) => bSet.has(g)) : pGids[0];
      if (hit) kpiByBranch[br] = groupNameById.get(hit) ?? "";
    }
    return {
      productCode: p.sku.trim(),
      productName: p.name.trim(),
      groupName: p.product_group?.name?.trim() || p.category?.name?.trim() || "",
      kpiByBranch
    };
  });

  const allWorkDays = listCalendarWorkingDays(env.workdays, "agent", 0, year, month);
  const planWorkDays = allWorkDays.length || 26;
  const maxSalesYmd = salesRows.reduce((m, r) => (r.dateYmd > m ? r.dateYmd : m), "");
  const elapsedWorkDays = allWorkDays.filter((d) => d <= (maxSalesYmd || effectiveReportYmd)).length;

  return {
    tenantId, tenantName: tenant.name, tenantSlug: tenant.slug, timeZone: env.timeZone,
    year, month, daysInMonth: totalDays, reportDateYmd: effectiveReportYmd,
    mainSheetName: resolveResMonthSheetName(year, month, opts.sheetNameMode ?? "month"),
    planWorkDays, elapsedWorkDays, branches, categories, priceTypes,
    teams, salesRows, debtRows, matrixBranches, kpiMatrix,
    programPayments, cashDeskPayments,
    planBlocks: buildPlanBlocks(teams),
    cashPaymentLabel: detectCashPaymentLabel(cashDeskPayments.map((c) => c.paymentType)),
    generatedAtIso: now.toISOString()
  };
}
