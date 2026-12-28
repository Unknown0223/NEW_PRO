/** Detail Exceldan yetishmayotgan mijozlarni bare ID bilan yaratish. */
import type { PrismaClient } from "@prisma/client";
import {
  collectDetailClientSeeds,
  type DetailClientSeed
} from "./andijon-detail-sales.pure";
import type { DetailLine } from "./andijon-detail-sales-parse";

const TENANT = 1;
const POMPI_DIRECTION_ID = 1;

export type EnsureClientsStats = {
  created: number;
  existing: number;
  reactivated: number;
  assignments: number;
};

type ExistingClient = {
  id: number;
  client_code: string | null;
  is_active: boolean;
  warehouse_id: number | null;
};

export async function ensureAndijonDetailClients(
  prisma: PrismaClient,
  lines: DetailLine[],
  opts: {
    warehouseId: number;
    cashDeskId: number;
    agentCodePrefix?: string;
    defaultRegion?: string;
  }
): Promise<EnsureClientsStats> {
  const agentCodePrefix = opts.agentCodePrefix ?? "PMAND";
  const defaultRegion = opts.defaultRegion ?? "Andijon";
  const seeds = collectDetailClientSeeds(lines);
  const codes = seeds.map((s) => s.clientCode);
  const existing = await prisma.client.findMany({
    where: {
      tenant_id: TENANT,
      client_code: { in: codes },
      merged_into_client_id: null
    },
    select: {
      id: true,
      client_code: true,
      is_active: true,
      warehouse_id: true
    }
  });
  const byCode = new Map<string, ExistingClient[]>();
  for (const c of existing) {
    const code = c.client_code!;
    const list = byCode.get(code) ?? [];
    list.push(c);
    byCode.set(code, list);
  }

  // Merge qilingan dublikat → survivor «bor» (yangi bo‘sh kartochka ochilmasin).
  const mergedOnly = await prisma.client.findMany({
    where: {
      tenant_id: TENANT,
      client_code: { in: codes },
      merged_into_client_id: { not: null }
    },
    select: { client_code: true, merged_into_client_id: true }
  });
  for (const m of mergedOnly) {
    if (!m.client_code || byCode.has(m.client_code)) continue;
    const survivor = await prisma.client.findFirst({
      where: {
        id: m.merged_into_client_id!,
        tenant_id: TENANT,
        merged_into_client_id: null
      },
      select: {
        id: true,
        client_code: true,
        is_active: true,
        warehouse_id: true
      }
    });
    if (!survivor) continue;
    byCode.set(m.client_code, [survivor]);
  }

  const pickExisting = (code: string): ExistingClient | null => {
    const list = byCode.get(code) ?? [];
    if (list.length === 0) return null;
    return [...list].sort((a, b) => {
      const aw = a.warehouse_id === opts.warehouseId ? 0 : 1;
      const bw = b.warehouse_id === opts.warehouseId ? 0 : 1;
      if (aw !== bw) return aw - bw;
      const aa = a.is_active ? 0 : 1;
      const ba = b.is_active ? 0 : 1;
      if (aa !== ba) return aa - ba;
      return a.id - b.id;
    })[0]!;
  };

  const have = new Set(byCode.keys());
  const missing = seeds.filter((s) => !have.has(s.clientCode));

  const agents = await prisma.user.findMany({
    where: { tenant_id: TENANT, code: { startsWith: agentCodePrefix } },
    select: { id: true, code: true }
  });
  const agentByCode = new Map(
    agents.filter((a) => a.code).map((a) => [a.code!.toUpperCase(), a.id])
  );
  const links = await prisma.slotUserLink.findMany({
    where: {
      tenant_id: TENANT,
      ended_at: null,
      user: { code: { startsWith: agentCodePrefix } }
    },
    select: {
      user_id: true,
      slot_id: true,
      slot: { select: { direction_id: true, deleted_at: true } }
    }
  });
  const slotByUser = new Map<number, { slotId: number; directionId: number | null }>();
  for (const l of links) {
    if (l.slot.deleted_at) continue;
    if (!slotByUser.has(l.user_id)) {
      slotByUser.set(l.user_id, {
        slotId: l.slot_id,
        directionId: l.slot.direction_id ?? POMPI_DIRECTION_ID
      });
    }
  }

  let reactivated = 0;
  for (const seed of seeds) {
    const row = pickExisting(seed.clientCode);
    if (!row) continue;
    if (row.is_active && row.warehouse_id === opts.warehouseId) continue;
    if (row.is_active && row.warehouse_id !== opts.warehouseId) continue;
    const otherActive = await prisma.client.findFirst({
      where: {
        tenant_id: TENANT,
        client_code: seed.clientCode,
        is_active: true,
        merged_into_client_id: null,
        NOT: { id: row.id }
      },
      select: { id: true }
    });
    if (otherActive) continue;
    const agentId = seed.agentCode
      ? agentByCode.get(seed.agentCode.toUpperCase()) ?? null
      : null;
    await prisma.client.update({
      where: { id: row.id },
      data: {
        is_active: true,
        warehouse_id: opts.warehouseId,
        cash_desk_id: opts.cashDeskId,
        ...(agentId != null ? { agent_id: agentId } : {}),
        ...(seed.name ? { name: seed.name.slice(0, 200) } : {}),
        region: seed.region || defaultRegion
      }
    });
    row.is_active = true;
    row.warehouse_id = opts.warehouseId;
    reactivated += 1;
  }

  let created = 0;
  for (const seed of missing) {
    const agentId = seed.agentCode
      ? agentByCode.get(seed.agentCode.toUpperCase()) ?? null
      : null;
    await prisma.client.create({
      data: {
        tenant_id: TENANT,
        client_code: seed.clientCode.slice(0, 32),
        name: seed.name.slice(0, 200) || seed.clientCode,
        address: seed.address || null,
        region: seed.region || defaultRegion,
        inn: seed.inn || null,
        agent_id: agentId,
        warehouse_id: opts.warehouseId,
        cash_desk_id: opts.cashDeskId,
        is_active: true
      }
    });
    created += 1;
  }

  const all = await prisma.client.findMany({
    where: {
      tenant_id: TENANT,
      client_code: { in: codes },
      merged_into_client_id: null,
      warehouse_id: opts.warehouseId,
      is_active: true
    },
    select: { id: true, client_code: true, agent_id: true }
  });
  let assignments = 0;
  for (const c of all) {
    if (!c.agent_id) continue;
    const slot = slotByUser.get(c.agent_id);
    if (!slot) continue;
    await prisma.clientAgentAssignment.upsert({
      where: { client_id_slot: { client_id: c.id, slot: 1 } },
      create: {
        tenant_id: TENANT,
        client_id: c.id,
        slot: 1,
        agent_id: c.agent_id,
        work_slot_id: slot.slotId,
        auto_assign_status: "assigned",
        lock_type: "none"
      },
      update: {
        agent_id: c.agent_id,
        work_slot_id: slot.slotId,
        auto_assign_status: "assigned"
      }
    });
    assignments += 1;
  }

  return { created, existing: have.size, reactivated, assignments };
}

export function seedsPreview(lines: DetailLine[]): DetailClientSeed[] {
  return collectDetailClientSeeds(lines);
}
