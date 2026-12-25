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

describe.skipIf(!dbReady)("staff transfer create API", () => {
  let tenantId = 0;
  let adminId = 0;
  let cashierId = 0;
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
        name: `Кассир перевод ${stamp}`,
        login: `st_cash_${stamp}`,
        password_hash: admin.password_hash,
        role: "cashier",
        manager_user_id: adminId
      }
    });
    cashierId = cashier.id;
  });

  afterAll(async () => {
    if (cashierId) {
      await prisma.staffTransferRequest.deleteMany({ where: { tenant_id: tenantId, user_id: cashierId } });
      await prisma.user.deleteMany({ where: { id: cashierId, tenant_id: tenantId } });
    }
    if (tenantId) {
      await prisma.workSlot.deleteMany({
        where: { tenant_id: tenantId, label: "Оператор перевод", slot_code: { startsWith: "STO" } }
      });
    }
    if (tenantId) {
      await prisma.tenant.update({ where: { id: tenantId }, data: { settings: prevSettings as object } });
    }
    await prisma.$disconnect();
    await app.close();
  });

  it("rahbarsiz, ruxsatsiz va admin maqsad rad etiladi; ochiq so'rov takrorlanmaydi", async () => {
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
      .send({ slot_code: `STO${stamp}`.slice(0, 16), label: "Оператор перевод", slot_type: "operator" });
    expect(slot.status).toBe(201);
    const slotId = slot.body.data.id as number;

    const noReason = await request(app.server)
      .post("/api/test1/staff-transfers")
      .set("Authorization", `Bearer ${token}`)
      .send({
        user_id: cashierId,
        to_role: "operator",
        to_slot_id: slotId,
        effective_date: "2026-12-25",
        approval_mode: "all",
        reason: "ab"
      });
    expect(noReason.status).toBe(400);

    const adminTarget = await request(app.server)
      .post("/api/test1/staff-transfers")
      .set("Authorization", `Bearer ${token}`)
      .send({
        user_id: cashierId,
        to_role: "admin",
        effective_date: "2026-12-25",
        approval_mode: "any",
        reason: "нельзя админом"
      });
    expect(adminTarget.status).toBe(400);
    expect(adminTarget.body.error).toBe("AdminTargetForbidden");

    await prisma.user.update({ where: { id: cashierId }, data: { manager_user_id: null } });
    const noManager = await request(app.server)
      .post("/api/test1/staff-transfers")
      .set("Authorization", `Bearer ${token}`)
      .send({
        user_id: cashierId,
        to_role: "operator",
        to_slot_id: slotId,
        effective_date: "2026-12-25",
        approval_mode: "all",
        reason: "нет руководителя"
      });
    expect(noManager.status).toBe(400);
    expect(noManager.body.error).toBe("NoManager");
    await prisma.user.update({ where: { id: cashierId }, data: { manager_user_id: adminId } });

    const created = await request(app.server)
      .post("/api/test1/staff-transfers")
      .set("Authorization", `Bearer ${token}`)
      .send({
        user_id: cashierId,
        to_role: "operator",
        to_slot_id: slotId,
        effective_date: "2026-12-25",
        approval_mode: "all",
        reason: "перевод в операторы"
      });
    expect(created.status).toBe(201);

    const again = await request(app.server)
      .post("/api/test1/staff-transfers")
      .set("Authorization", `Bearer ${token}`)
      .send({
        user_id: cashierId,
        to_role: "operator",
        to_slot_id: slotId,
        effective_date: "2026-12-25",
        approval_mode: "all",
        reason: "повторная заявка"
      });
    expect(again.status).toBe(409);
    expect(again.body.error).toBe("OpenRequestExists");

    const emptyComment = await request(app.server)
      .post(`/api/test1/staff-transfers/${created.body.data.id}/approve`)
      .set("Authorization", `Bearer ${token}`)
      .send({ comment: "  " });
    expect(emptyComment.status).toBe(400);

    await prisma.workSlot.update({ where: { id: slotId }, data: { is_active: false } });
  });
});
