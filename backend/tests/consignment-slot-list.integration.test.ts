import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PrismaClient } from "@prisma/client";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { buildApp } from "../src/app";
import {
  buildConsignmentImportTemplateBuffer,
  importConsignmentLimitsFromBuffer
} from "../src/modules/consignment/consignment-import.xlsx";
import { listConsignmentAgents } from "../src/modules/consignment/consignment.service";

const marker = join(__dirname, ".db-integration-ready");
const dbReady = existsSync(marker) && readFileSync(marker, "utf8").trim() === "1";
const app = buildApp();
const prisma = new PrismaClient();
const stamp = Date.now();

async function adminToken(): Promise<string> {
  const login = await request(app.server).post("/api/auth/login").send({
    slug: "test1",
    login: "admin",
    password: "secret123"
  });
  expect(login.status).toBe(200);
  return login.body.accessToken as string;
}

describe.skipIf(!dbReady)("consignment list follows active work slots", () => {
  let tenantId = 0;
  let directionId = 0;
  let adminHash = "";
  let linkedUserId = 0;
  let inactiveUserId = 0;
  let linkedSlotId = 0;
  let inactiveSlotId = 0;
  let vacantSlotId = 0;
  let inactiveSlotCode = "";
  let vacantSlotCode = "";

  beforeAll(async () => {
    await app.ready();
    const tenant = await prisma.tenant.findUnique({ where: { slug: "test1" } });
    if (!tenant) throw new Error("test1 tenant missing");
    tenantId = tenant.id;
    const direction = await prisma.tradeDirection.findFirst({
      where: { tenant_id: tenantId },
      select: { id: true }
    });
    if (!direction) throw new Error("test1 direction missing");
    directionId = direction.id;
    const admin = await prisma.user.findFirst({
      where: { tenant_id: tenantId, login: "admin" },
      select: { password_hash: true }
    });
    if (!admin) throw new Error("admin missing");
    adminHash = admin.password_hash;

    const linked = await prisma.user.create({
      data: {
        tenant_id: tenantId,
        name: `Kons faol ${stamp}`,
        login: `csg_on_${stamp}`,
        password_hash: adminHash,
        role: "agent",
        is_active: true,
        trade_direction_id: directionId,
        code: `CON${stamp}`.slice(0, 12)
      }
    });
    linkedUserId = linked.id;
    const inactive = await prisma.user.create({
      data: {
        tenant_id: tenantId,
        name: `Kons nofaol ${stamp}`,
        login: `csg_off_${stamp}`,
        password_hash: adminHash,
        role: "agent",
        is_active: false,
        trade_direction_id: directionId,
        code: `COF${stamp}`.slice(0, 12)
      }
    });
    inactiveUserId = inactive.id;

    const linkedSlot = await prisma.workSlot.create({
      data: {
        tenant_id: tenantId,
        slot_code: `CSON${stamp}`.slice(0, 20),
        label: `Faol joy ${stamp}`,
        slot_type: "agent",
        is_active: true,
        direction_id: directionId,
        consignment: true,
        consignment_limit_amount: 1000
      }
    });
    linkedSlotId = linkedSlot.id;
    inactiveSlotCode = `CSOF${stamp}`.slice(0, 20);
    const inactiveSlot = await prisma.workSlot.create({
      data: {
        tenant_id: tenantId,
        slot_code: inactiveSlotCode,
        label: `Nofaol joy ${stamp}`,
        slot_type: "agent",
        is_active: true,
        direction_id: directionId,
        consignment: true,
        consignment_limit_amount: 2000
      }
    });
    inactiveSlotId = inactiveSlot.id;
    vacantSlotCode = `CSVC${stamp}`.slice(0, 20);
    const vacantSlot = await prisma.workSlot.create({
      data: {
        tenant_id: tenantId,
        slot_code: vacantSlotCode,
        label: `Bosh joy ${stamp}`,
        slot_type: "agent",
        is_active: true,
        direction_id: directionId,
        consignment: false
      }
    });
    vacantSlotId = vacantSlot.id;

    await prisma.slotUserLink.createMany({
      data: [
        { tenant_id: tenantId, slot_id: linkedSlotId, user_id: linkedUserId },
        { tenant_id: tenantId, slot_id: inactiveSlotId, user_id: inactiveUserId }
      ]
    });
  });

  afterAll(async () => {
    const slotIds = [linkedSlotId, inactiveSlotId, vacantSlotId].filter((id) => id > 0);
    if (slotIds.length > 0) {
      await prisma.slotUserLink.deleteMany({ where: { slot_id: { in: slotIds } } });
      await prisma.workSlot.deleteMany({ where: { id: { in: slotIds } } });
    }
    const userIds = [linkedUserId, inactiveUserId].filter((id) => id > 0);
    if (userIds.length > 0) await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await prisma.$disconnect();
    await app.close();
  });

  it("lists active workplaces with linked, inactive, and unlinked staff", async () => {
    const { data } = await listConsignmentAgents(tenantId, { trade_direction_id: directionId });
    const bySlot = new Map(data.map((r) => [r.work_slot_code, r]));
    expect(
      bySlot.get((await prisma.workSlot.findUnique({ where: { id: linkedSlotId } }))!.slot_code)
        ?.name
    ).toBe(`Kons faol ${stamp}`);
    expect(bySlot.get(inactiveSlotCode)?.name).toBe(`Kons nofaol ${stamp}`);
    expect(bySlot.get(inactiveSlotCode)?.is_active).toBe(false);
    expect(bySlot.get(vacantSlotCode)?.name).toBe(`Bosh joy ${stamp}`);
    expect(bySlot.get(vacantSlotCode)?.id).toBe(0);
  });

  it("saves a limit on an inactive occupant and on a vacant workplace", async () => {
    const token = await adminToken();
    const inactiveRes = await request(app.server)
      .patch("/api/test1/consignment/agents/bulk-rows")
      .set("Authorization", `Bearer ${token}`)
      .send({
        rows: [
          {
            slot_id: inactiveSlotId,
            user_id: inactiveUserId,
            consignment: true,
            consignment_limit_amount: "3500",
            consignment_ignore_previous_months_debt: false
          }
        ]
      });
    expect(inactiveRes.status).toBe(200);

    const vacantRes = await request(app.server)
      .patch("/api/test1/consignment/agents/bulk-rows")
      .set("Authorization", `Bearer ${token}`)
      .send({
        rows: [
          {
            slot_id: vacantSlotId,
            consignment: true,
            consignment_limit_amount: "4100",
            consignment_ignore_previous_months_debt: false
          }
        ]
      });
    expect(vacantRes.status).toBe(200);

    const inactiveSlot = await prisma.workSlot.findUnique({ where: { id: inactiveSlotId } });
    const vacantSlot = await prisma.workSlot.findUnique({ where: { id: vacantSlotId } });
    const inactiveUser = await prisma.user.findUnique({ where: { id: inactiveUserId } });
    expect(inactiveSlot?.consignment_limit_amount?.toString()).toBe("3500");
    expect(inactiveUser?.consignment_limit_amount?.toString()).toBe("3500");
    expect(vacantSlot?.consignment_limit_amount?.toString()).toBe("4100");
    expect(vacantSlot?.consignment).toBe(true);
  });

  it("includes inactive and vacant workplaces in the bulk limit proposal", async () => {
    const token = await adminToken();
    const res = await request(app.server)
      .get("/api/test1/consignment/limits/proposal")
      .query({
        source: "month",
        year_month: "2026-11",
        trade_direction_id: directionId
      })
      .set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(200);
    const names = (res.body.data as Array<{ name: string; slot_id: number }>).map((r) => r.name);
    expect(names).toContain(`Kons nofaol ${stamp}`);
    expect(names).toContain(`Bosh joy ${stamp}`);
    expect(
      (res.body.data as Array<{ slot_id: number }>).some((r) => r.slot_id === vacantSlotId)
    ).toBe(true);
  });

  it("applies a bulk limit to a vacant workplace by slot id", async () => {
    const token = await adminToken();
    const res = await request(app.server)
      .post("/api/test1/consignment/limits/apply")
      .set("Authorization", `Bearer ${token}`)
      .send({
        rows: [{ slot_id: vacantSlotId, limit_amount: "5200" }],
        source: "month",
        year_month: "2026-11"
      });
    expect(res.status).toBe(200);
    const vacantSlot = await prisma.workSlot.findUnique({ where: { id: vacantSlotId } });
    expect(vacantSlot?.consignment_limit_amount?.toString()).toBe("5200");
  });

  it("includes inactive and vacant workplaces in the import template and imports by slot code", async () => {
    const buf = await buildConsignmentImportTemplateBuffer(tenantId, directionId);
    const wb = XLSX.read(buf, { type: "buffer" });
    const sheet = wb.Sheets[wb.SheetNames[0]!];
    const rows = XLSX.utils.sheet_to_json<Record<string, string>>(sheet);
    const names = rows.map((r) => String(r["Название Т.П."] ?? ""));
    expect(names).toContain(`Kons nofaol ${stamp}`);
    expect(names).toContain(`Bosh joy ${stamp}`);

    const importWb = XLSX.utils.book_new();
    const importWs = XLSX.utils.json_to_sheet(
      [
        {
          "Смарт-код": vacantSlotCode,
          "Код агента": "",
          "Название Т.П.": `Bosh joy ${stamp}`,
          Консигнация: "Да",
          "Установленный лимит": "6300",
          "Без долгов прош. мес.": "Нет"
        },
        {
          "Смарт-код": inactiveSlotCode,
          "Код агента": "",
          "Название Т.П.": `Kons nofaol ${stamp}`,
          Консигнация: "Да",
          "Установленный лимит": "6400",
          "Без долгов прош. мес.": "Нет"
        }
      ],
      {
        header: [
          "Смарт-код",
          "Код агента",
          "Название Т.П.",
          "Консигнация",
          "Установленный лимит",
          "Без долгов прош. мес."
        ]
      }
    );
    XLSX.utils.book_append_sheet(importWb, importWs, "Консигнация");
    const importBuf = XLSX.write(importWb, { type: "buffer", bookType: "xlsx" }) as Buffer;
    const result = await importConsignmentLimitsFromBuffer(tenantId, directionId, importBuf, null);
    expect(result.errors).toEqual([]);
    expect(result.updated).toBe(2);
    const vacantSlot = await prisma.workSlot.findUnique({ where: { id: vacantSlotId } });
    const inactiveSlot = await prisma.workSlot.findUnique({ where: { id: inactiveSlotId } });
    expect(vacantSlot?.consignment_limit_amount?.toString()).toBe("6300");
    expect(inactiveSlot?.consignment_limit_amount?.toString()).toBe("6400");
  });

  it("transfers a limit from an inactive occupant workplace to a vacant workplace", async () => {
    await prisma.workSlot.update({
      where: { id: inactiveSlotId },
      data: { consignment: true, consignment_limit_amount: 8000 }
    });
    await prisma.workSlot.update({
      where: { id: vacantSlotId },
      data: { consignment: true, consignment_limit_amount: 1000 }
    });
    const token = await adminToken();
    const res = await request(app.server)
      .post("/api/test1/consignment/limits/transfer")
      .set("Authorization", `Bearer ${token}`)
      .send({
        from_slot_id: inactiveSlotId,
        to_slot_id: vacantSlotId,
        amount: "500"
      });
    expect(res.status).toBe(200);
    const inactiveSlot = await prisma.workSlot.findUnique({ where: { id: inactiveSlotId } });
    const vacantSlot = await prisma.workSlot.findUnique({ where: { id: vacantSlotId } });
    expect(inactiveSlot?.consignment_limit_amount?.toString()).toBe("7500");
    expect(vacantSlot?.consignment_limit_amount?.toString()).toBe("1500");
  });
});
