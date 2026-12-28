import { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import { appendTenantAuditEvent } from "../../lib/tenant-audit";
import {
  assertIsVoided,
  assertNotVoided,
  restoreVoidedCode,
  softRestoreData,
  softVoidData,
  voidCodeSuffix
} from "../../lib/soft-void";
import { getWorkSlotDetail } from "./work-slots.query";
import {
  bulkPatchActiveUsersOnSlots,
  hasActiveUserAttrsPatch,
  hasOccupantUserAttrsPatch,
  hasWorkplaceGeoAttrsPatch,
  occupantUserUpdateData,
  type ActiveUserAttrsPatch
} from "./work-slots.user-attrs";
import {
  applySlotConfigPatch,
  clearWorkplaceFieldsOnUser,
  hasSlotConfigPatch,
  mirrorSlotConfigToUser,
  type SlotConfigPatch
} from "./work-slots.config-mirror";
import { mergeMobileConfigPatch } from "../staff/agent-mobile-config.patch";
import { parseMobileConfigV1 } from "../staff/agent-mobile-config.parse";
import { unassignUserFromSlot } from "./work-slots.assign";
import { resolveBranchCodesPatch } from "./work-slots.multi-bindings";
import {
  assertSupervisorUserId,
  syncAfterAgentSlotOccupancyChange,
  syncSupervisorTeamToUsers,
  validateSuperviseeAgentSlotIds
} from "./work-slots.supervisor-team";
import { assertSlotCodeMatchesType, isValidSlotCode, normalizeSlotCode } from "./work-slots.codes";

export { suggestNextSlotCode } from "./work-slots.codes";

export {
  listWorkSlots,
  getWorkSlotDetail,
  getSlotHistory,
  listSlotDebtCollectors
} from "./work-slots.query";
export {
  assignUserToSlot,
  unassignUserFromSlot,
  getAssignChecklist
} from "./work-slots.assign";
export {
  patchAssignmentLock,
  listPendingAssignments,
  resolvePendingAssignment,
  countPendingReviews,
  markAssignmentPendingReview,
  assertOrderAgentAllowedForClient
} from "./work-slots.lock";
export { getWorkSlotActivityReport } from "./work-slots.kpi";

export async function createWorkSlot(
  tenantId: number,
  body: {
    slot_code: string;
    label?: string | null;
    branch_code?: string | null;
    branch_codes?: string[];
    direction_id?: number | null;
    slot_type?: string;
    is_active?: boolean;
    sort_order?: number;
  },
  actorUserId?: number | null
) {
  const code = normalizeSlotCode(body.slot_code);
  if (!code || !isValidSlotCode(code)) throw new Error("VALIDATION");
  const slotType = body.slot_type ?? "agent";
  assertSlotCodeMatchesType(code, slotType);

  if (body.direction_id != null) {
    const dir = await prisma.tradeDirection.findFirst({
      where: { id: body.direction_id, tenant_id: tenantId },
      select: { id: true }
    });
    if (!dir) throw new Error("BAD_DIRECTION");
  }

  const branches = resolveBranchCodesPatch({
    existingCodes: [],
    existingPrimary: null,
    branch_codes: body.branch_codes,
    branch_code: body.branch_code
  });

  try {
    const row = await prisma.workSlot.create({
      data: {
        tenant_id: tenantId,
        slot_code: code,
        label: body.label?.trim() || null,
        branch_code: branches?.branch_code ?? null,
        branch_codes: branches?.branch_codes ?? [],
        direction_id: body.direction_id ?? null,
        slot_type: slotType,
        is_active: body.is_active !== false,
        sort_order: body.sort_order ?? 0
      }
    });
    await appendTenantAuditEvent({
      tenantId,
      actorUserId: actorUserId ?? null,
      entityType: "work_slot",
      entityId: row.id,
      action: "work_slot.create",
      payload: { slot_code: row.slot_code, slot_type: row.slot_type }
    });
    return getWorkSlotDetail(tenantId, row.id);
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      throw new Error("CODE_TAKEN");
    }
    throw e;
  }
}

export async function patchWorkSlot(
  tenantId: number,
  slotId: number,
  body: {
    label?: string | null;
    branch_code?: string | null;
    branch_codes?: string[];
    direction_id?: number | null;
    slot_type?: string;
    is_active?: boolean;
    sort_order?: number;
    supervisee_agent_slot_ids?: number[];
    territory_zones?: string[];
    territory_oblasts?: string[];
    territory_cities?: string[];
  } & ActiveUserAttrsPatch &
    SlotConfigPatch,
  actorUserId?: number | null
) {
  const existing = await prisma.workSlot.findFirst({
    where: { id: slotId, tenant_id: tenantId },
    select: {
      id: true,
      territory: true,
      slot_type: true,
      slot_code: true,
      branch_code: true,
      branch_codes: true
    }
  });
  if (!existing) throw new Error("NOT_FOUND");

  if (body.slot_type !== undefined && body.slot_type !== existing.slot_type) {
    assertSlotCodeMatchesType(existing.slot_code, body.slot_type);
  }

  if (body.direction_id !== undefined && body.direction_id != null) {
    const dir = await prisma.tradeDirection.findFirst({
      where: { id: body.direction_id, tenant_id: tenantId },
      select: { id: true }
    });
    if (!dir) throw new Error("BAD_DIRECTION");
  }

  if (body.supervisor_user_id !== undefined) {
    await assertSupervisorUserId(tenantId, body.supervisor_user_id);
  }

  const branchesResolved = resolveBranchCodesPatch({
    existingCodes: existing.branch_codes ?? [],
    existingPrimary: existing.branch_code,
    branch_codes: body.branch_codes,
    branch_code: body.branch_code
  });

  const slotData: Prisma.WorkSlotUpdateInput = {
    ...(body.label !== undefined ? { label: body.label?.trim() || null } : {}),
    ...(branchesResolved
      ? { branch_code: branchesResolved.branch_code, branch_codes: branchesResolved.branch_codes }
      : {}),
    ...(body.direction_id !== undefined ? { direction_id: body.direction_id } : {}),
    ...(body.slot_type !== undefined ? { slot_type: body.slot_type } : {}),
    ...(body.is_active !== undefined ? { is_active: body.is_active } : {}),
    ...(body.sort_order !== undefined ? { sort_order: body.sort_order } : {})
  };

  const configPatch: SlotConfigPatch = {
    territory_zone: body.territory_zone,
    territory_oblast: body.territory_oblast,
    territory_city: body.territory_city,
    territory_zones: body.territory_zones,
    territory_oblasts: body.territory_oblasts,
    territory_cities: body.territory_cities,
    territories: body.territories,
    warehouse_id: body.warehouse_id,
    warehouse_ids: body.warehouse_ids,
    return_warehouse_id: body.return_warehouse_id,
    cash_desk_id: body.cash_desk_id,
    cash_desk_ids: body.cash_desk_ids,
    price_type: body.price_type,
    price_types: body.price_types,
    entitlements: body.entitlements,
    consignment: body.consignment,
    consignment_limit_amount: body.consignment_limit_amount,
    consignment_ignore_previous_months_debt: body.consignment_ignore_previous_months_debt,
    consignment_close_day: body.consignment_close_day,
    consignment_close_hour: body.consignment_close_hour,
    consignment_close_minute: body.consignment_close_minute,
    supervisor_user_id: body.supervisor_user_id,
    warehouse_staff_entitlements: body.warehouse_staff_entitlements,
    expeditor_assignment_rules: body.expeditor_assignment_rules
  };

  const teamTouched = body.supervisee_agent_slot_ids !== undefined;

  try {
    await prisma.$transaction(async (tx) => {
      if (teamTouched) {
        const slotType = body.slot_type ?? existing.slot_type;
        if (slotType !== "supervisor") throw new Error("BAD_SUPERVISEE_AGENT_SLOTS");
        const ids = await validateSuperviseeAgentSlotIds(
          tx,
          tenantId,
          body.supervisee_agent_slot_ids ?? []
        );
        (slotData as Prisma.WorkSlotUncheckedUpdateInput).supervisee_agent_slot_ids = ids;
      }

      if (Object.keys(slotData).length > 0) {
        await tx.workSlot.update({ where: { id: slotId }, data: slotData });
      }
      const active = await tx.slotUserLink.findFirst({
        where: { slot_id: slotId, ended_at: null },
        select: { user_id: true }
      });
      if (hasSlotConfigPatch(configPatch) || hasWorkplaceGeoAttrsPatch(body)) {
        await applySlotConfigPatch(tx, tenantId, slotId, configPatch, existing.territory);
        if (active) {
          await mirrorSlotConfigToUser(tx, tenantId, slotId, active.user_id);
        }
      } else if (active && branchesResolved) {
        await mirrorSlotConfigToUser(tx, tenantId, slotId, active.user_id);
      }
      if (active && hasOccupantUserAttrsPatch(body)) {
        await tx.user.update({
          where: { id: active.user_id },
          data: occupantUserUpdateData(body)
        });
      }
      if (teamTouched) {
        await syncSupervisorTeamToUsers(tx, tenantId, slotId);
      } else if (
        (body.slot_type ?? existing.slot_type) === "agent" &&
        (hasSlotConfigPatch(configPatch) || hasWorkplaceGeoAttrsPatch(body) || Boolean(branchesResolved))
      ) {
        // Config mirror supervisor ni o‘zgartirmaydi; jamoa bog‘lanishini qayta tiklash.
        await syncAfterAgentSlotOccupancyChange(tx, tenantId, slotId);
      }
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      throw new Error("CODE_TAKEN");
    }
    throw e;
  }

  await appendTenantAuditEvent({
    tenantId,
    actorUserId: actorUserId ?? null,
    entityType: "work_slot",
    entityId: slotId,
    action: "work_slot.update",
    payload: body as unknown as Record<string, unknown>
  });

  return getWorkSlotDetail(tenantId, slotId);
}

export async function bulkPatchWorkSlots(
  tenantId: number,
  body: {
    slot_ids: number[];
    delete?: true;
    unassign?: true;
    revoke_sessions?: true;
    is_active?: boolean;
    label?: string | null;
    branch_code?: string | null;
    branch_codes?: string[];
    direction_id?: number | null;
    slot_type?: string;
    territory_zones?: string[];
    territory_oblasts?: string[];
    territory_cities?: string[];
    supervisee_agent_slot_ids?: number[];
    mobile_config_mode?: "merge" | "replace";
  } & ActiveUserAttrsPatch &
    SlotConfigPatch,
  actorUserId?: number | null
) {
  const ids = [...new Set(body.slot_ids)];
  if (!ids.length) throw new Error("EMPTY_IDS");
  if (ids.length > 500) throw new Error("TOO_MANY");

  const found = await prisma.workSlot.count({
    where: { tenant_id: tenantId, id: { in: ids } }
  });
  if (found !== ids.length) throw new Error("BAD_SLOT_IDS");

  if (body.slot_type !== undefined) {
    const slotsForType = await prisma.workSlot.findMany({
      where: { tenant_id: tenantId, id: { in: ids } },
      select: { slot_code: true }
    });
    for (const s of slotsForType) {
      assertSlotCodeMatchesType(s.slot_code, body.slot_type);
    }
  }

  if (body.delete === true) {
    const slots = await prisma.workSlot.findMany({
      where: { tenant_id: tenantId, id: { in: ids } },
      select: { id: true, slot_code: true, deleted_at: true }
    });
    for (const s of slots) {
      assertNotVoided(s);
    }
    const openLinks = await prisma.slotUserLink.findMany({
      where: { tenant_id: tenantId, slot_id: { in: slots.map((s) => s.id) }, ended_at: null },
      select: { slot_id: true }
    });
    for (const link of openLinks) {
      await unassignUserFromSlot(tenantId, link.slot_id, actorUserId ?? null, "Рабочее место удалено");
    }
    await prisma.$transaction(
      slots.map((s) =>
        prisma.workSlot.update({
          where: { id: s.id },
          data: {
            ...softVoidData(actorUserId ?? null, null, { includeReason: false }),
            is_active: false,
            slot_code: voidCodeSuffix(s.slot_code, s.id, 32)
          }
        })
      )
    );
    await appendTenantAuditEvent({
      tenantId,
      actorUserId: actorUserId ?? null,
      entityType: "work_slot",
      entityId: ids[0]!,
      action: "work_slot.void",
      payload: { slot_ids: ids, deleted: slots.length, soft: true }
    });
    return { deleted: slots.length };
  }

  if (body.revoke_sessions === true) {
    const links = await prisma.slotUserLink.findMany({
      where: { tenant_id: tenantId, slot_id: { in: ids }, ended_at: null },
      select: { user_id: true }
    });
    const userIds = [...new Set(links.map((l) => l.user_id))];
    const skipped_no_user = ids.length - userIds.length;
    let sessions_revoked = 0;
    if (userIds.length > 0) {
      const revoked = await prisma.refreshToken.updateMany({
        where: {
          tenant_id: tenantId,
          user_id: { in: userIds },
          revoked_at: null
        },
        data: { revoked_at: new Date() }
      });
      sessions_revoked = revoked.count;
    }
    await appendTenantAuditEvent({
      tenantId,
      actorUserId: actorUserId ?? null,
      entityType: "work_slot",
      entityId: ids[0]!,
      action: "work_slot.sessions.revoke",
      payload: { slot_ids: ids, user_ids: userIds, sessions_revoked, skipped_no_user }
    });
    return { sessions_revoked, users_revoked: userIds.length, skipped_no_user };
  }

  if (body.unassign === true) {
    let unassigned = 0;
    let skipped_no_user = 0;
    for (const slotId of ids) {
      try {
        await unassignUserFromSlot(tenantId, slotId, actorUserId ?? null);
        unassigned++;
      } catch (e) {
        if (e instanceof Error && e.message === "NO_ACTIVE_USER") {
          skipped_no_user++;
          continue;
        }
        throw e;
      }
    }
    await appendTenantAuditEvent({
      tenantId,
      actorUserId: actorUserId ?? null,
      entityType: "work_slot",
      entityId: ids[0]!,
      action: "work_slot.unassign",
      payload: { slot_ids: ids, unassigned, skipped_no_user }
    });
    return { unassigned, skipped_no_user };
  }

  if (body.direction_id !== undefined && body.direction_id != null) {
    const dir = await prisma.tradeDirection.findFirst({
      where: { id: body.direction_id, tenant_id: tenantId },
      select: { id: true }
    });
    if (!dir) throw new Error("BAD_DIRECTION");
  }

  const configPatch: SlotConfigPatch = {
    ...(body.territory_zone !== undefined ? { territory_zone: body.territory_zone } : {}),
    ...(body.territory_oblast !== undefined ? { territory_oblast: body.territory_oblast } : {}),
    ...(body.territory_city !== undefined ? { territory_city: body.territory_city } : {}),
    ...(body.territory_zones !== undefined ? { territory_zones: body.territory_zones } : {}),
    ...(body.territory_oblasts !== undefined ? { territory_oblasts: body.territory_oblasts } : {}),
    ...(body.territory_cities !== undefined ? { territory_cities: body.territory_cities } : {}),
    ...(body.territories !== undefined ? { territories: body.territories } : {}),
    ...(body.return_warehouse_id !== undefined
      ? { return_warehouse_id: body.return_warehouse_id }
      : {}),
    ...(body.price_type !== undefined ? { price_type: body.price_type } : {}),
    ...(body.price_types !== undefined ? { price_types: body.price_types } : {}),
    ...(body.entitlements !== undefined ? { entitlements: body.entitlements } : {}),
    ...(body.consignment !== undefined ? { consignment: body.consignment } : {}),
    ...(body.consignment_limit_amount !== undefined
      ? { consignment_limit_amount: body.consignment_limit_amount }
      : {}),
    ...(body.consignment_ignore_previous_months_debt !== undefined
      ? { consignment_ignore_previous_months_debt: body.consignment_ignore_previous_months_debt }
      : {}),
    ...(body.consignment_close_day !== undefined
      ? { consignment_close_day: body.consignment_close_day }
      : {}),
    ...(body.consignment_close_hour !== undefined
      ? { consignment_close_hour: body.consignment_close_hour }
      : {}),
    ...(body.consignment_close_minute !== undefined
      ? { consignment_close_minute: body.consignment_close_minute }
      : {}),
    ...(body.supervisor_user_id !== undefined
      ? { supervisor_user_id: body.supervisor_user_id }
      : {}),
    ...(body.warehouse_staff_entitlements !== undefined
      ? { warehouse_staff_entitlements: body.warehouse_staff_entitlements }
      : {}),
    ...(body.expeditor_assignment_rules !== undefined
      ? { expeditor_assignment_rules: body.expeditor_assignment_rules }
      : {})
  };
  const hasConfigPatch = hasSlotConfigPatch(configPatch);

  const data: {
    is_active?: boolean;
    label?: string | null;
    branch_code?: string | null;
    branch_codes?: string[];
    direction_id?: number | null;
    slot_type?: string;
  } = {};
  if (body.is_active !== undefined) data.is_active = body.is_active;
  if (body.label !== undefined) data.label = body.label?.trim() || null;
  if (body.slot_type !== undefined) data.slot_type = body.slot_type;
  if (body.direction_id !== undefined) data.direction_id = body.direction_id;

  const branchCodes =
    body.branch_codes?.map((c) => c.trim()).filter((c): c is string => Boolean(c)) ?? [];
  const branchCodeSingle =
    body.branch_code !== undefined ? body.branch_code?.trim() || null : undefined;

  // Geo territory — faqat configPatch (daraxt resolve). Round-robin bare city saqlamasin.
  const userAttrs: ActiveUserAttrsPatch = {
    ...(body.warehouse_id !== undefined ? { warehouse_id: body.warehouse_id } : {}),
    ...(body.warehouse_ids !== undefined ? { warehouse_ids: body.warehouse_ids } : {}),
    ...(body.cash_desk_id !== undefined ? { cash_desk_id: body.cash_desk_id } : {}),
    ...(body.cash_desk_ids !== undefined ? { cash_desk_ids: body.cash_desk_ids } : {}),
    ...(body.position !== undefined ? { position: body.position } : {}),
    ...(body.app_access !== undefined ? { app_access: body.app_access } : {}),
    ...(body.max_sessions !== undefined ? { max_sessions: body.max_sessions } : {}),
    ...(body.require_face_login !== undefined
      ? { require_face_login: body.require_face_login }
      : {})
  };

  const hasBranchPatch = branchCodeSingle !== undefined || branchCodes.length > 0;
  const hasSlotDataPatch = Object.keys(data).length > 0 || hasBranchPatch;
  const hasUserPatch = hasActiveUserAttrsPatch(userAttrs);
  const teamTouched = body.supervisee_agent_slot_ids !== undefined;

  if (!hasSlotDataPatch && !hasUserPatch && !hasConfigPatch && !teamTouched) {
    throw new Error("EMPTY_PATCH");
  }

  let updated = 0;
  if (Object.keys(data).length > 0) {
    const result = await prisma.workSlot.updateMany({
      where: { tenant_id: tenantId, id: { in: ids } },
      data
    });
    updated = result.count;
  }

  if (branchCodes.length > 0) {
    const resolved = resolveBranchCodesPatch({
      existingCodes: [],
      existingPrimary: null,
      branch_codes: branchCodes
    });
    const result = await prisma.workSlot.updateMany({
      where: { tenant_id: tenantId, id: { in: ids } },
      data: {
        branch_code: resolved?.branch_code ?? null,
        branch_codes: resolved?.branch_codes ?? []
      }
    });
    updated = Math.max(updated, result.count);
  } else if (branchCodeSingle !== undefined) {
    const result = await prisma.workSlot.updateMany({
      where: { tenant_id: tenantId, id: { in: ids } },
      data: {
        branch_code: branchCodeSingle,
        branch_codes: branchCodeSingle ? [branchCodeSingle] : []
      }
    });
    updated = Math.max(updated, result.count);
  }

  let users_updated = 0;
  let skipped_no_user = 0;
  if (hasBranchPatch && !hasConfigPatch) {
    for (const slotId of ids) {
      await prisma.$transaction(async (tx) => {
        const link = await tx.slotUserLink.findFirst({
          where: { tenant_id: tenantId, slot_id: slotId, ended_at: null },
          select: { user_id: true }
        });
        if (link) {
          await mirrorSlotConfigToUser(tx, tenantId, slotId, link.user_id);
          users_updated += 1;
        }
        const slotMeta = await tx.workSlot.findFirst({
          where: { id: slotId, tenant_id: tenantId },
          select: { slot_type: true }
        });
        if (slotMeta?.slot_type === "agent") {
          await syncAfterAgentSlotOccupancyChange(tx, tenantId, slotId);
        }
      });
    }
  }

  if (hasUserPatch) {
    const r = await bulkPatchActiveUsersOnSlots(tenantId, ids, userAttrs);
    users_updated = r.users_updated;
    skipped_no_user = r.skipped_no_user;
  }

  if (hasConfigPatch) {
    for (const slotId of ids) {
      await prisma.$transaction(async (tx) => {
        const slot = await tx.workSlot.findFirst({
          where: { id: slotId, tenant_id: tenantId },
          select: { territory: true, entitlements: true }
        });
        if (!slot) return;

        let entitlementsPatch = configPatch.entitlements;
        if (entitlementsPatch !== undefined) {
          const prev =
            slot.entitlements != null &&
            typeof slot.entitlements === "object" &&
            !Array.isArray(slot.entitlements)
              ? { ...(slot.entitlements as Record<string, unknown>) }
              : {};
          const next =
            entitlementsPatch != null &&
            typeof entitlementsPatch === "object" &&
            !Array.isArray(entitlementsPatch)
              ? (entitlementsPatch as Record<string, unknown>)
              : {};
          // mobile_config joy manbasi — bulk merge saqlaydi (next ustun).
          const merged = { ...prev, ...next };
          if (
            body.mobile_config_mode !== "replace" &&
            next.mobile_config != null &&
            typeof next.mobile_config === "object" &&
            !Array.isArray(next.mobile_config)
          ) {
            const patchMc = parseMobileConfigV1(next.mobile_config);
            if (patchMc) {
              const storedMc = parseMobileConfigV1(prev.mobile_config);
              merged.mobile_config = mergeMobileConfigPatch(storedMc, patchMc);
            }
          }
          entitlementsPatch = merged;
        }

        await applySlotConfigPatch(
          tx,
          tenantId,
          slotId,
          { ...configPatch, entitlements: entitlementsPatch },
          slot.territory
        );

        const link = await tx.slotUserLink.findFirst({
          where: { tenant_id: tenantId, slot_id: slotId, ended_at: null },
          select: { user_id: true }
        });
        if (link) {
          await mirrorSlotConfigToUser(tx, tenantId, slotId, link.user_id);
          users_updated += 1;
        } else {
          skipped_no_user += 1;
        }
      });
      const slotMeta = await prisma.workSlot.findFirst({
        where: { id: slotId, tenant_id: tenantId },
        select: { slot_type: true }
      });
      if (slotMeta?.slot_type === "agent") {
        await prisma.$transaction(async (tx) => {
          await syncAfterAgentSlotOccupancyChange(tx, tenantId, slotId);
        });
      }
      updated = Math.max(updated, ids.length);
    }
  }

  if (teamTouched) {
    for (const slotId of ids) {
      await prisma.$transaction(async (tx) => {
        const slot = await tx.workSlot.findFirst({
          where: { id: slotId, tenant_id: tenantId },
          select: { slot_type: true }
        });
        if (!slot || slot.slot_type !== "supervisor") {
          throw new Error("BAD_SUPERVISEE_AGENT_SLOTS");
        }
        const teamIds = await validateSuperviseeAgentSlotIds(
          tx,
          tenantId,
          body.supervisee_agent_slot_ids ?? []
        );
        await tx.workSlot.update({
          where: { id: slotId },
          data: { supervisee_agent_slot_ids: teamIds }
        });
        await syncSupervisorTeamToUsers(tx, tenantId, slotId);
      });
    }
    updated = Math.max(updated, ids.length);
  }

  await appendTenantAuditEvent({
    tenantId,
    actorUserId: actorUserId ?? null,
    entityType: "work_slot",
    entityId: ids[0]!,
    action: "work_slot.update",
    payload: { slot_ids: ids, updated, users_updated, skipped_no_user }
  });

  return { updated, users_updated, skipped_no_user };
}

export async function restoreWorkSlots(
  tenantId: number,
  slotIds: number[],
  actorUserId?: number | null
) {
  const ids = [...new Set(slotIds)];
  if (!ids.length) throw new Error("EMPTY_IDS");
  if (ids.length > 500) throw new Error("TOO_MANY");

  const slots = await prisma.workSlot.findMany({
    where: { tenant_id: tenantId, id: { in: ids } },
    select: { id: true, slot_code: true, deleted_at: true }
  });
  if (slots.length !== ids.length) throw new Error("BAD_SLOT_IDS");
  for (const s of slots) assertIsVoided(s);

  await prisma.$transaction(
    slots.map((s) =>
      prisma.workSlot.update({
        where: { id: s.id },
        data: {
          ...softRestoreData({ includeReason: false }),
          is_active: true,
          slot_code: restoreVoidedCode(s.slot_code).slice(0, 32)
        }
      })
    )
  );
  await appendTenantAuditEvent({
    tenantId,
    actorUserId: actorUserId ?? null,
    entityType: "work_slot",
    entityId: ids[0]!,
    action: "work_slot.restore",
    payload: { slot_ids: ids, restored: slots.length }
  });
  return { restored: slots.length };
}
