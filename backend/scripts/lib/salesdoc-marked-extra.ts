/** Kassa kartasi balansi va faol xodimning ish joyi. */
import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import type { PrismaClient } from "@prisma/client";
import type { loadSalesDoc } from "./salesdoc-andijon-load";
import {
  isRosterStaffCode,
  pickExistingStaffUserId
} from "./salesdoc-branch-staff-dedupe.pure";
import { isTombstonedStaffIdentity } from "../../src/modules/staff/staff-tombstone.pure";
import { boundFilialTerritory, filialKeyFromOblast } from "./salesdoc-filial-territory.pure";

const TENANT = 1;

/** Filial/oblast + SD territory (district) — region hech qachon shahar bo‘lmasin. */
export async function syncClientOblastTerritory(
  prisma: PrismaClient,
  clientId: Map<string, number>,
  clients: ReturnType<typeof loadSalesDoc>["clients"],
  oblast: string,
  warehouseId: number,
  cashDeskId: number
): Promise<void> {
  const byTerritory = new Map<string, number[]>();
  for (const c of clients) {
    const id = clientId.get(c.id.slice(0, 32));
    if (!id) continue;
    const rawTerritory = (c.territory || c.region || "").slice(0, 120);
    const filial = filialKeyFromOblast(oblast);
    const territory = filial ? boundFilialTerritory(filial, rawTerritory) ?? "" : rawTerritory;
    const list = byTerritory.get(territory) ?? [];
    list.push(id);
    byTerritory.set(territory, list);
  }
  for (const [territory, ids] of byTerritory) {
    for (let i = 0; i < ids.length; i += 400) {
      await prisma.client.updateMany({
        where: { id: { in: ids.slice(i, i + 400) } },
        data: {
          region: oblast,
          district: territory || null,
          warehouse_id: warehouseId,
          cash_desk_id: cashDeskId
        }
      });
    }
  }
}

/** Kassa kartasidagi, clients.json da yo‘q kodlar (masalan Filial Klent / y2_2300). */
export const SALESDOC_BALANCE_ONLY_NAMES: Readonly<Record<string, string>> = {
  y2_2300: "Filial Klent"
};

export async function ensureClientsFromCardBalances(
  prisma: PrismaClient,
  root: string,
  clientId: Map<string, number>,
  warehouseId: number,
  cashDeskId: number,
  branch: string
): Promise<number> {
  const file = path.join(root, "06-pul", "client-balances.json");
  if (!fs.existsSync(file)) return 0;
  const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as {
    clients?: Array<{ id?: string; balance?: number }>;
  };
  let created = 0;
  for (const row of parsed.clients ?? []) {
    const code = String(row.id ?? "").slice(0, 32);
    if (!code || clientId.has(code)) continue;
    if (!Number.isFinite(row.balance)) continue;
    // Nol kartalar / boshqa ombordagi kod — faqat nomlangan orphan (Filial Klent)
    if (Number(row.balance) === 0 && !SALESDOC_BALANCE_ONLY_NAMES[code]) continue;
    const existing = await prisma.client.findFirst({
      where: { tenant_id: TENANT, client_code: { equals: code, mode: "insensitive" } },
      select: { id: true }
    });
    if (existing) {
      await prisma.client.update({
        where: { id: existing.id },
        data: {
          ...(SALESDOC_BALANCE_ONLY_NAMES[code]
            ? { name: SALESDOC_BALANCE_ONLY_NAMES[code] }
            : {}),
          warehouse_id: warehouseId,
          cash_desk_id: cashDeskId,
          region: branch, // chaqiruvchi oblast beradi
          is_active: true
        }
      });
      clientId.set(code, existing.id);
      continue;
    }
    const name = (SALESDOC_BALANCE_ONLY_NAMES[code] ?? code).slice(0, 300);
    const client = await prisma.client.create({
      data: {
        tenant_id: TENANT,
        client_code: code,
        name,
        region: branch,
        is_active: true,
        warehouse_id: warehouseId,
        cash_desk_id: cashDeskId
      }
    });
    clientId.set(code, client.id);
    created += 1;
  }
  return created;
}

export async function applyCardBalances(
  prisma: PrismaClient,
  root: string,
  clientId: Map<string, number>
): Promise<number> {
  const file = path.join(root, "06-pul", "client-balances.json");
  if (!fs.existsSync(file)) return 0;
  const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as {
    clients?: Array<{ id?: string; balance?: number }>;
  };
  let written = 0;
  for (const row of parsed.clients ?? []) {
    const code = String(row.id ?? "").slice(0, 32);
    const id = clientId.get(code);
    if (!id || !Number.isFinite(row.balance)) continue;
    const balance = Math.round(Number(row.balance) * 100) / 100;
    await prisma.clientBalance.upsert({
      where: { tenant_id_client_id: { tenant_id: TENANT, client_id: id } },
      create: { tenant_id: TENANT, client_id: id, balance },
      update: { balance }
    });
    written += 1;
  }
  return written;
}

type Person = {
  id: string;
  name: string;
  phone?: string;
  role: "agent" | "expeditor" | "supervisor" | "operator";
};

const SKIP_USER_NAMES = /^(admin|administrator|menajer|менеджер|директор|derektor|rm\b)/i;

export async function openActiveStaff(
  prisma: PrismaClient,
  branch: string,
  warehouseId: number,
  cashDeskId: number,
  data: ReturnType<typeof loadSalesDoc>
) {
  const covered = new Set<string>();
  const people: Person[] = [];
  const push = (p: Person) => {
    const key = `${p.role}:${p.id}`;
    if (covered.has(key) || !p.name.trim()) return;
    covered.add(key);
    people.push(p);
  };
  // SalesDoc ba'zan active=false qiladi — barcha nomli agent/dastavchik/SVR kerak
  for (const a of data.staff.agents) {
    if (a.name) push({ id: a.id, name: a.name, phone: a.phone, role: "agent" });
  }
  for (const a of data.staff.expeditors) {
    if (a.name) push({ id: a.id, name: a.name, role: "expeditor" });
  }
  for (const a of data.staff.supervisors) {
    if (a.name) push({ id: a.id, name: a.name, role: "supervisor" });
  }
  const named = new Set(
    people.map((p) => p.name.toLowerCase().replace(/[''`ʻʼ‘’]/g, "").replace(/\s+/g, " ").trim())
  );
  for (const u of data.staff.users) {
    const n = u.name.toLowerCase().replace(/[''`ʻʼ‘’]/g, "").replace(/\s+/g, " ").trim();
    if (!u.name || SKIP_USER_NAMES.test(u.name) || named.has(n)) continue;
    push({ id: u.id, name: u.name, role: "operator" });
    named.add(n);
  }

  const branchUsers = await prisma.user.findMany({
    where: {
      tenant_id: TENANT,
      OR: [
        { branch: { equals: branch, mode: "insensitive" } },
        { branch: { contains: branch.slice(0, 4), mode: "insensitive" } }
      ]
    },
    select: {
      id: true,
      name: true,
      role: true,
      code: true,
      login: true,
      phone: true,
      dismissed_at: true,
      is_active: true
    }
  });

  let users = 0;
  let slots = 0;
  let reused = 0;
  for (const person of people) {
    const role = await prisma.role.upsert({
      where: { tenant_id_key: { tenant_id: TENANT, key: person.role } },
      create: { tenant_id: TENANT, key: person.role, name: person.role, is_system: true },
      update: {}
    });
    const importCode = `SD-${branch.slice(0, 3)}-${person.role.slice(0, 2)}-${person.id}`.slice(
      0,
      64
    );
    let existingId =
      pickExistingStaffUserId(person, branchUsers) ??
      (
        await prisma.user.findFirst({
          where: { tenant_id: TENANT, code: importCode },
          select: { id: true }
        })
      )?.id ??
      null;

    if (existingId != null) {
      const existingRow =
        branchUsers.find((u) => u.id === existingId) ??
        (await prisma.user.findFirst({
          where: { id: existingId },
          select: {
            id: true,
            code: true,
            login: true,
            dismissed_at: true,
            is_active: true
          }
        }));
      // DEL / dismissed hodimni SalesDoc qayta ochmasin
      if (
        existingRow &&
        (isTombstonedStaffIdentity(existingRow) || existingRow.dismissed_at != null)
      ) {
        existingId = null;
        continue;
      }
    }

    let user = existingId
      ? await prisma.user.update({
          where: { id: existingId },
          data: {
            is_active: true,
            branch,
            warehouse_id: warehouseId,
            phone: person.phone || undefined,
            must_change_password: false,
            app_access: true,
            role: person.role,
            dismissed_at: null
          }
        })
      : null;

    if (user) {
      reused += 1;
      const idx = branchUsers.findIndex((u) => u.id === user!.id);
      if (idx >= 0) {
        branchUsers[idx] = {
          id: user.id,
          name: user.name,
          role: user.role,
          code: user.code,
          phone: user.phone
        };
      } else {
        branchUsers.push({
          id: user.id,
          name: user.name,
          role: user.role,
          code: user.code,
          phone: user.phone
        });
      }
    } else {
      user = await prisma.user.create({
        data: {
          tenant_id: TENANT,
          name: person.name.slice(0, 200),
          login: `sd-${importCode}`.toLowerCase().slice(0, 64),
          password_hash: bcrypt.hashSync(
            process.env.SALESDOC_STAFF_PASSWORD?.trim() || "unknown",
            8
          ),
          role: person.role,
          code: importCode,
          branch,
          phone: person.phone || null,
          is_active: true,
          can_authorize: true,
          app_access: true,
          warehouse_id: warehouseId
        }
      });
      branchUsers.push({
        id: user.id,
        name: user.name,
        role: user.role,
        code: user.code,
        phone: user.phone
      });
      users += 1;
    }
    await prisma.userRole.upsert({
      where: { user_id_role_id: { user_id: user.id, role_id: role.id } },
      create: { user_id: user.id, role_id: role.id },
      update: {}
    });
    const linked = await prisma.slotUserLink.findFirst({
      where: { tenant_id: TENANT, user_id: user.id, ended_at: null },
      select: { slot_id: true }
    });
    if (linked) {
      await prisma.workSlot.update({
        where: { id: linked.slot_id },
        data: {
          is_active: true,
          branch_code: branch,
          warehouse_id: warehouseId,
          cash_desk_id: cashDeskId
        }
      });
      slots += 1;
    } else if (!isRosterStaffCode(user.code)) {
      // Roster hodimda slot yo‘q bo‘lsa ham SD slot ochilmaydi — roster skripti yaratadi
      const slotCode = importCode.slice(0, 32);
      const slot = await prisma.workSlot.upsert({
        where: { tenant_id_slot_code: { tenant_id: TENANT, slot_code: slotCode } },
        create: {
          tenant_id: TENANT,
          slot_code: slotCode,
          label: person.name.slice(0, 120),
          branch_code: branch,
          branch_codes: [branch],
          slot_type: person.role,
          is_active: true,
          warehouse_id: warehouseId,
          warehouse_ids: [warehouseId],
          cash_desk_id: cashDeskId,
          cash_desk_ids: [cashDeskId]
        },
        update: {
          is_active: true,
          warehouse_id: warehouseId,
          cash_desk_id: cashDeskId,
          branch_code: branch
        }
      });
      const onSlot = await prisma.slotUserLink.findFirst({
        where: { tenant_id: TENANT, slot_id: slot.id, ended_at: null },
        select: { id: true, user_id: true }
      });
      if (onSlot?.user_id === user.id) {
        slots += 1;
      } else {
        if (onSlot) {
          await prisma.slotUserLink.update({
            where: { id: onSlot.id },
            data: { ended_at: new Date() }
          });
        }
        await prisma.slotUserLink.create({
          data: { tenant_id: TENANT, slot_id: slot.id, user_id: user.id }
        });
        slots += 1;
      }
    }
  }
  return { users, slots, reused };
}
