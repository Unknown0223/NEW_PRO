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

describe.skipIf(!dbReady)("staff transfer apply", () => {
  let tenantId = 0;
  let adminId = 0;
  let cashierId = 0;
  let deskId = 0;
  let slotId = 0;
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
    const cashier = await prisma.user.create({
      data: {
        tenant_id: tenantId,
        name: `Кассир сила ${stamp}`,
        login: `st_apply_${stamp}`,
        password_hash: admin.password_hash,
        role: "cashier",
        manager_user_id: adminId
      }
    });
    cashierId = cashier.id;
    const desk = await prisma.cashDesk.create({
      data: { tenant_id: tenantId, name: `Касса перевод ${stamp}` }
    });
    deskId = desk.id;
    await prisma.cashDeskUserLink.create({
      data: { cash_desk_id: deskId, user_id: cashierId, link_role: "cashier" }
    });
    await prisma.refreshToken.create({
      data: {
        tenant_id: tenantId,
        user_id: cashierId,
        token_hash: `st-apply-${stamp}`,
        family_id: "11111111-1111-4111-8111-111111111111",
        expires_at: new Date(Date.now() + 86_400_000)
      }
    });
  });

  afterAll(async () => {
    if (cashierId) {
      await prisma.staffRoleHistory.deleteMany({ where: { tenant_id: tenantId, user_id: cashierId } });
      await prisma.staffTransferRequest.deleteMany({ where: { tenant_id: tenantId, user_id: cashierId } });
      await prisma.refreshToken.deleteMany({ where: { user_id: cashierId } });
      await prisma.slotUserLink.deleteMany({ where: { user_id: cashierId } });
      await prisma.cashDeskUserLink.deleteMany({ where: { user_id: cashierId } });
      await prisma.user.deleteMany({ where: { id: cashierId } });
    }
    if (slotId) await prisma.workSlot.deleteMany({ where: { id: slotId } });
    if (deskId) await prisma.cashDesk.deleteMany({ where: { id: deskId } });
    if (tenantId) await prisma.tenant.update({ where: { id: tenantId }, data: { settings: prevSettings as object } });
    await prisma.$disconnect();
    await app.close();
  });

  it("tasdiqdan keyin rol, kassa, joy, sessiya va tarix bitta oqimda o'zgaradi", async () => {
    const token = await adminToken();
    const settings = readStaffTransferSettings(prevSettings);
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
      .send({ slot_code: `STA${stamp}`.slice(0, 16), label: "Оператор сила", slot_type: "operator" });
    expect(slot.status).toBe(201);
    slotId = slot.body.data.id as number;

    const future = await request(app.server)
      .post("/api/test1/staff-transfers")
      .set("Authorization", `Bearer ${token}`)
      .send({
        user_id: cashierId,
        to_role: "operator",
        to_slot_id: slotId,
        effective_date: "2099-01-01",
        approval_mode: "any",
        reason: "дата ещё не наступила"
      });
    expect(future.status).toBe(201);
    const approvedFuture = await request(app.server)
      .post(`/api/test1/staff-transfers/${future.body.data.id}/approve`)
      .set("Authorization", `Bearer ${token}`)
      .send({ comment: "согласовано заранее" });
    expect(approvedFuture.status).toBe(200);
    expect(approvedFuture.body.data.status).toBe("approved");
    const stillCashier = await prisma.user.findUnique({ where: { id: cashierId }, select: { role: true } });
    expect(stillCashier?.role).toBe("cashier");

    const cancelApproved = await request(app.server)
      .post(`/api/test1/staff-transfers/${future.body.data.id}/cancel`)
      .set("Authorization", `Bearer ${token}`);
    expect(cancelApproved.status).toBe(409);
    await prisma.staffTransferRequest.update({
      where: { id: future.body.data.id as number },
      data: { status: "cancelled" }
    });

    const today = new Date().toISOString().slice(0, 10);
    const created = await request(app.server)
      .post("/api/test1/staff-transfers")
      .set("Authorization", `Bearer ${token}`)
      .send({
        user_id: cashierId,
        to_role: "operator",
        to_slot_id: slotId,
        effective_date: today,
        approval_mode: "any",
        reason: "перевод сегодня"
      });
    expect(created.status).toBe(201);
    const decided = await request(app.server)
      .post(`/api/test1/staff-transfers/${created.body.data.id}/approve`)
      .set("Authorization", `Bearer ${token}`)
      .send({ comment: "можно переводить" });
    expect(decided.status).toBe(200);
    expect(decided.body.data.status).toBe("applied");

    const user = await prisma.user.findUnique({ where: { id: cashierId }, select: { role: true } });
    expect(user?.role).toBe("operator");
    const deskLinks = await prisma.cashDeskUserLink.count({ where: { user_id: cashierId, link_role: "cashier" } });
    expect(deskLinks).toBe(0);
    const slotLink = await prisma.slotUserLink.findFirst({
      where: { user_id: cashierId, slot_id: slotId, ended_at: null }
    });
    expect(slotLink).toBeTruthy();
    const tokens = await prisma.refreshToken.findMany({ where: { user_id: cashierId } });
    expect(tokens.every((t) => t.revoked_at != null)).toBe(true);
    const history = await prisma.staffRoleHistory.findFirst({ where: { user_id: cashierId, request_id: created.body.data.id } });
    expect(history?.from_role).toBe("cashier");
    expect(history?.to_role).toBe("operator");
  });
});
