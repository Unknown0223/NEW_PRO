import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PrismaClient } from "@prisma/client";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../src/app";
import { readStaffTransferSettings } from "../src/modules/staff-transfer/staff-transfer-settings.pure";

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

describe.skipIf(!dbReady)("staff transfer hire fire director slot", () => {
  let tenantId = 0;
  let adminId = 0;
  let directorId = 0;
  let hiredId = 0;
  let deskId = 0;
  let slotId = 0;
  let directorSlotId = 0;
  let cashierId = 0;
  let otherOpId = 0;
  let candidateId = 0;
  let prevSettings: unknown;

  beforeAll(async () => {
    await app.ready();
    const tenant = await prisma.tenant.findUnique({ where: { slug: "test1" } });
    if (!tenant) throw new Error("test1 tenant missing");
    tenantId = tenant.id;
    prevSettings = tenant.settings;
    const admin = await prisma.user.findFirst({ where: { tenant_id: tenantId, login: "admin" } });
    if (!admin) throw new Error("admin missing");
    adminId = admin.id;
    const director = await prisma.user.create({
      data: {
        tenant_id: tenantId,
        name: `Директор перевод ${stamp}`,
        login: `st_dir_${stamp}`,
        password_hash: admin.password_hash,
        role: "director",
        manager_user_id: null
      }
    });
    directorId = director.id;
    const cashier = await prisma.user.create({
      data: {
        tenant_id: tenantId,
        name: `Кассир слот ${stamp}`,
        login: `st_slot_${stamp}`,
        password_hash: admin.password_hash,
        role: "cashier",
        manager_user_id: adminId
      }
    });
    cashierId = cashier.id;
    const other = await prisma.user.create({
      data: {
        tenant_id: tenantId,
        name: `Оператор слот ${stamp}`,
        login: `st_op_${stamp}`,
        password_hash: admin.password_hash,
        role: "operator",
        manager_user_id: adminId
      }
    });
    otherOpId = other.id;
    const desk = await prisma.cashDesk.create({
      data: { tenant_id: tenantId, name: `Касса приём ${stamp}` }
    });
    deskId = desk.id;
  });

  afterAll(async () => {
    const ids = [directorId, cashierId, otherOpId, hiredId, candidateId].filter((id) => id > 0);
    if (ids.length) {
      await prisma.staffRoleHistory.deleteMany({ where: { tenant_id: tenantId, user_id: { in: ids } } });
      await prisma.staffTransferRequest.deleteMany({
        where: { tenant_id: tenantId, OR: [{ user_id: { in: ids } }, { hire_login: `st_hire_${stamp}` }] }
      });
      await prisma.slotUserLink.deleteMany({ where: { user_id: { in: ids } } });
      await prisma.cashDeskUserLink.deleteMany({ where: { user_id: { in: ids } } });
      await prisma.refreshToken.deleteMany({ where: { user_id: { in: ids } } });
      await prisma.user.deleteMany({ where: { id: { in: ids } } });
    }
    if (slotId) await prisma.workSlot.deleteMany({ where: { id: slotId } });
    if (directorSlotId) await prisma.workSlot.deleteMany({ where: { id: directorSlotId } });
    if (deskId) await prisma.cashDesk.deleteMany({ where: { id: deskId } });
    if (tenantId) await prisma.tenant.update({ where: { id: tenantId }, data: { settings: prevSettings as object } });
    await prisma.$disconnect();
    await app.close();
  });

  it("direktor rahbarsiz so'rov yubora oladi", async () => {
    const token = await adminToken();
    const settings = readStaffTransferSettings(prevSettings);
    const save = await request(app.server)
      .put("/api/test1/settings/staff-transfers")
      .set("Authorization", `Bearer ${token}`)
      .send({
        ...settings,
        allowed_transitions: [...settings.allowed_transitions, { from: "director", to: "sales_director" }],
        approver_user_ids: [...new Set([...settings.approver_user_ids, adminId])]
      });
    expect(save.status).toBe(200);

    const slot = await request(app.server)
      .post("/api/test1/work-slots")
      .set("Authorization", `Bearer ${token}`)
      .send({ slot_code: `STD${stamp}`.slice(0, 16), label: "Директор продаж", slot_type: "sales_director" });
    expect(slot.status).toBe(201);
    directorSlotId = slot.body.data.id as number;

    const created = await request(app.server)
      .post("/api/test1/staff-transfers")
      .set("Authorization", `Bearer ${token}`)
      .send({
        user_id: directorId,
        to_role: "sales_director",
        to_slot_id: directorSlotId,
        effective_date: "2026-12-25",
        approval_mode: "any",
        reason: "директор без руководителя"
      });
    expect(created.status).toBe(201);
    expect(created.body.data.status).toBe("pending");
  });

  it("ishga qabul va bo'shatish kuchga kiradi", async () => {
    const token = await adminToken();
    const today = new Date().toISOString().slice(0, 10);
    const candidate = await prisma.user.create({
      data: {
        tenant_id: tenantId,
        name: `Кассир приём ${stamp}`,
        login: `st_hire_${stamp}`,
        password_hash: (await prisma.user.findFirst({ where: { id: adminId, tenant_id: tenantId } }))!.password_hash,
        role: "operator",
        manager_user_id: adminId,
        is_active: false
      }
    });
    candidateId = candidate.id;
    const hire = await request(app.server)
      .post("/api/test1/staff-transfers")
      .set("Authorization", `Bearer ${token}`)
      .send({
        kind: "hire",
        user_id: candidate.id,
        to_role: "cashier",
        to_cash_desk_id: deskId,
        to_manager_user_id: adminId,
        effective_date: today,
        approval_mode: "any",
        reason: "новый кассир"
      });
    expect(hire.status).toBe(201);
    const hired = await request(app.server)
      .post(`/api/test1/staff-transfers/${hire.body.data.id}/approve`)
      .set("Authorization", `Bearer ${token}`)
      .send({ comment: "принимаем" });
    expect(hired.status).toBe(200);
    expect(hired.body.data.status).toBe("applied");
    const user = await prisma.user.findFirst({ where: { tenant_id: tenantId, id: candidate.id } });
    expect(user?.role).toBe("cashier");
    expect(user?.is_active).toBe(true);
    hiredId = user!.id;
    const deskLink = await prisma.cashDeskUserLink.findFirst({ where: { user_id: hiredId, cash_desk_id: deskId } });
    expect(deskLink).toBeTruthy();

    const fire = await request(app.server)
      .post("/api/test1/staff-transfers")
      .set("Authorization", `Bearer ${token}`)
      .send({
        kind: "fire",
        user_id: hiredId,
        effective_date: today,
        approval_mode: "any",
        reason: "увольнение кассира"
      });
    expect(fire.status).toBe(201);
    const fired = await request(app.server)
      .post(`/api/test1/staff-transfers/${fire.body.data.id}/approve`)
      .set("Authorization", `Bearer ${token}`)
      .send({ comment: "увольняем" });
    expect(fired.status).toBe(200);
    const after = await prisma.user.findUnique({ where: { id: hiredId }, select: { is_active: true } });
    expect(after?.is_active).toBe(false);
  });

  it("ochiq so'rov band qilgan joyga boshqa xodim biriktirilmaydi", async () => {
    const token = await adminToken();
    const settings = readStaffTransferSettings(
      (await prisma.tenant.findUnique({ where: { id: tenantId } }))?.settings
    );
    const save = await request(app.server)
      .put("/api/test1/settings/staff-transfers")
      .set("Authorization", `Bearer ${token}`)
      .send({
        ...settings,
        allowed_transitions: [...settings.allowed_transitions, { from: "cashier", to: "operator" }],
        approver_user_ids: [...new Set([...settings.approver_user_ids, adminId])]
      });
    expect(save.status).toBe(200);

    const slot = await request(app.server)
      .post("/api/test1/work-slots")
      .set("Authorization", `Bearer ${token}`)
      .send({ slot_code: `STS${stamp}`.slice(0, 16), label: "Оператор бронь", slot_type: "operator" });
    expect(slot.status).toBe(201);
    slotId = slot.body.data.id as number;

    const created = await request(app.server)
      .post("/api/test1/staff-transfers")
      .set("Authorization", `Bearer ${token}`)
      .send({
        user_id: cashierId,
        to_role: "operator",
        to_slot_id: slotId,
        effective_date: "2099-01-01",
        approval_mode: "any",
        reason: "бронь места"
      });
    expect(created.status).toBe(201);

    const assign = await request(app.server)
      .post(`/api/test1/work-slots/${slotId}/assign`)
      .set("Authorization", `Bearer ${token}`)
      .send({ user_id: otherOpId });
    expect(assign.status).toBe(409);
  });
});
