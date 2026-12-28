import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { buildApp } from "../src/app";

const marker = join(__dirname, ".db-integration-ready");
const dbReady = existsSync(marker) && readFileSync(marker, "utf8").trim() === "1";

const app = buildApp();
const prisma = new PrismaClient();

async function adminToken(): Promise<string> {
  const loginResponse = await request(app.server).post("/api/auth/login").send({
    slug: "test1",
    login: "admin",
    password: "secret123"
  });
  expect(loginResponse.status).toBe(200);
  return loginResponse.body.accessToken as string;
}

describe.skipIf(!dbReady)("access supervisees on supervisor work slot", () => {
  const stamp = Date.now();
  let tenantId = 0;
  let supervisorId = 0;
  let agentId = 0;
  let supervisorSlotId = 0;
  let agentSlotId = 0;
  let vacantSlotId = 0;
  let slotlessAgentId = 0;
  let passwordHash = "";

  beforeAll(async () => {
    await app.ready();
    const tenant = await prisma.tenant.findUnique({ where: { slug: "test1" } });
    expect(tenant?.id).toBeDefined();
    tenantId = tenant!.id;
    const admin = await prisma.user.findFirst({
      where: { tenant_id: tenantId, login: "admin" },
      select: { password_hash: true }
    });
    expect(admin?.password_hash).toBeTruthy();
    passwordHash = admin!.password_hash;

    const supervisor = await prisma.user.create({
      data: {
        tenant_id: tenantId,
        name: "Access Slot SVR",
        login: `acc_svr_${stamp}`,
        password_hash: passwordHash,
        role: "supervisor",
        is_active: true
      }
    });
    supervisorId = supervisor.id;
    const agent = await prisma.user.create({
      data: {
        tenant_id: tenantId,
        name: "Access Slot Agent",
        login: `acc_ag_${stamp}`,
        password_hash: passwordHash,
        role: "agent",
        is_active: true
      }
    });
    agentId = agent.id;
    const slotless = await prisma.user.create({
      data: {
        tenant_id: tenantId,
        name: "Access Slotless Agent",
        login: `acc_sl_${stamp}`,
        password_hash: passwordHash,
        role: "agent",
        is_active: true
      }
    });
    slotlessAgentId = slotless.id;

    const token = await adminToken();
    const svrSlot = await request(app.server)
      .post("/api/test1/work-slots")
      .set("Authorization", `Bearer ${token}`)
      .send({ slot_code: `ACC-SVR-${stamp}`.slice(0, 20), slot_type: "supervisor" });
    expect(svrSlot.status).toBe(201);
    supervisorSlotId = svrSlot.body.data.id as number;
    const agSlot = await request(app.server)
      .post("/api/test1/work-slots")
      .set("Authorization", `Bearer ${token}`)
      .send({ slot_code: `ACC-AG-${stamp}`.slice(0, 20), slot_type: "agent" });
    expect(agSlot.status).toBe(201);
    agentSlotId = agSlot.body.data.id as number;
    const vacantSlot = await request(app.server)
      .post("/api/test1/work-slots")
      .set("Authorization", `Bearer ${token}`)
      .send({ slot_code: `ACC-VC-${stamp}`.slice(0, 20), slot_type: "agent" });
    expect(vacantSlot.status).toBe(201);
    vacantSlotId = vacantSlot.body.data.id as number;

    const assignSvr = await request(app.server)
      .post(`/api/test1/work-slots/${supervisorSlotId}/assign`)
      .set("Authorization", `Bearer ${token}`)
      .send({ user_id: supervisorId });
    expect(assignSvr.status).toBe(200);
    const assignAg = await request(app.server)
      .post(`/api/test1/work-slots/${agentSlotId}/assign`)
      .set("Authorization", `Bearer ${token}`)
      .send({ user_id: agentId });
    expect(assignAg.status).toBe(200);
  });

  afterAll(async () => {
    const now = new Date();
    if (supervisorSlotId || agentSlotId || vacantSlotId) {
      const ids = [supervisorSlotId, agentSlotId, vacantSlotId].filter((id) => id > 0);
      await prisma.slotUserLink.updateMany({
        where: { slot_id: { in: ids }, ended_at: null },
        data: { ended_at: now }
      });
      await prisma.workSlot.updateMany({
        where: { id: { in: ids } },
        data: { deleted_at: now, is_active: false, supervisee_agent_slot_ids: [] }
      });
    }
    if (agentId || slotlessAgentId) {
      await prisma.user.updateMany({
        where: { id: { in: [agentId, slotlessAgentId].filter((id) => id > 0) } },
        data: { supervisor_user_id: null, is_active: false }
      });
    }
    if (supervisorId) {
      await prisma.user.updateMany({
        where: { id: supervisorId },
        data: { is_active: false }
      });
    }
    await prisma.$disconnect();
    await app.close();
  });

  it("PATCH supervisee_user_ids writes the supervisor slot team instead of 400", async () => {
    const token = await adminToken();
    const res = await request(app.server)
      .patch(`/api/test1/access/users/${supervisorId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ supervisee_user_ids: [agentId] });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ ok: true });

    const slot = await prisma.workSlot.findUniqueOrThrow({
      where: { id: supervisorSlotId },
      select: { supervisee_agent_slot_ids: true }
    });
    expect(slot.supervisee_agent_slot_ids).toEqual([agentSlotId]);

    const agent = await prisma.user.findUniqueOrThrow({
      where: { id: agentId },
      select: { supervisor_user_id: true }
    });
    expect(agent.supervisor_user_id).toBe(supervisorId);

    const detail = await request(app.server)
      .get(`/api/test1/access/users/${supervisorId}/detail`)
      .set("Authorization", `Bearer ${token}`);
    expect(detail.status).toBe(200);
    const ids = (detail.body.data.supervisees as { id: number }[]).map((s) => s.id);
    expect(ids).toContain(agentId);
  });

  it("GET detail lists slot team occupants even when supervisor_user_id is empty", async () => {
    const token = await adminToken();
    await prisma.workSlot.update({
      where: { id: supervisorSlotId },
      data: { supervisee_agent_slot_ids: [agentSlotId] }
    });
    await prisma.user.update({
      where: { id: agentId },
      data: { supervisor_user_id: null }
    });
    await prisma.userStaffLink.deleteMany({ where: { user_id: supervisorId } });

    const detail = await request(app.server)
      .get(`/api/test1/access/users/${supervisorId}/detail`)
      .set("Authorization", `Bearer ${token}`);
    expect(detail.status).toBe(200);
    const ids = (detail.body.data.supervisees as { id: number }[]).map((s) => s.id);
    expect(ids).toContain(agentId);
  });

  it("PATCH rejects an agent without a work slot", async () => {
    const token = await adminToken();
    const res = await request(app.server)
      .patch(`/api/test1/access/users/${supervisorId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ supervisee_user_ids: [slotlessAgentId] });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("SUPERVISEE_PATCH");
  });

  it("PATCH keeps vacant agent slots already on the supervisor team", async () => {
    const token = await adminToken();
    await prisma.workSlot.update({
      where: { id: supervisorSlotId },
      data: { supervisee_agent_slot_ids: [agentSlotId, vacantSlotId] }
    });

    const res = await request(app.server)
      .patch(`/api/test1/access/users/${supervisorId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ supervisee_user_ids: [agentId] });
    expect(res.status).toBe(200);

    const slot = await prisma.workSlot.findUniqueOrThrow({
      where: { id: supervisorSlotId },
      select: { supervisee_agent_slot_ids: true }
    });
    expect([...slot.supervisee_agent_slot_ids].sort((a, b) => a - b)).toEqual(
      [agentSlotId, vacantSlotId].sort((a, b) => a - b)
    );
  });

  it("GET detail for a slotted supervisor omits slotless agents", async () => {
    const token = await adminToken();
    await prisma.user.update({
      where: { id: slotlessAgentId },
      data: { supervisor_user_id: supervisorId }
    });

    const detail = await request(app.server)
      .get(`/api/test1/access/users/${supervisorId}/detail`)
      .set("Authorization", `Bearer ${token}`);
    expect(detail.status).toBe(200);
    const ids = (detail.body.data.supervisees as { id: number }[]).map((s) => s.id);
    expect(ids).not.toContain(slotlessAgentId);
  });
});
