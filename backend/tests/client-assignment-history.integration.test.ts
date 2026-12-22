/**
 * История изменений клиентов: guruh obrabotkasi o'zgarishi tarixga yoziladi, ko'rib chiqiladi va tiklanadi.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import type { Prisma } from "@prisma/client";
import { prisma } from "../src/config/database";
import { loginForIntegrationTest } from "./test-auth.helpers";

const marker = join(__dirname, ".db-integration-ready");
const dbReady = existsSync(marker) && readFileSync(marker, "utf8").trim() === "1";
const SLUG = "test1";

describe.skipIf(!dbReady)("clients assignment history", () => {
  let app: FastifyInstance;
  let token = "";
  let tenantId = 0;
  let clientId = 0;
  let originalAgent = 0;
  let otherAgent = 0;
  let thirdAgent = 0;
  let savedRows: Array<Record<string, unknown>> = [];

  const api = () => ({
    patch: (path: string, body: object) =>
      request(app.server)
        .patch(`/api/${SLUG}${path}`)
        .set("Authorization", `Bearer ${token}`)
        .send(body),
    post: (path: string, body: object) =>
      request(app.server)
        .post(`/api/${SLUG}${path}`)
        .set("Authorization", `Bearer ${token}`)
        .send(body),
    get: (path: string) =>
      request(app.server).get(`/api/${SLUG}${path}`).set("Authorization", `Bearer ${token}`)
  });
  const setAgent = (agentId: number) =>
    api().patch("/clients/bulk-items", {
      items: [
        {
          client_id: clientId,
          patch: {
            agent_assignments: [{ slot: 1, agent_id: agentId }],
            agent_assignments_merge: true
          }
        }
      ]
    });
  const today = () => new Date(Date.now() + 5 * 3_600_000).toISOString().slice(0, 10);

  beforeAll(async () => {
    const mod = await import("../src/app");
    app = mod.buildApp();
    await app.ready();
    tenantId = (
      await prisma.tenant.findUniqueOrThrow({ where: { slug: SLUG }, select: { id: true } })
    ).id;
    const login = await loginForIntegrationTest(app, {
      slug: SLUG,
      login: "admin",
      password: "secret123"
    });
    token = login.body.accessToken as string;

    const { assertAgentCanTakeNewWork } =
      await import("../src/modules/work-slots/work-slots.agent-gate");
    const agents = await prisma.user.findMany({
      where: { tenant_id: tenantId, role: "agent", is_active: true },
      select: { id: true },
      orderBy: { id: "asc" }
    });
    const usable: number[] = [];
    for (const a of agents) {
      try {
        await assertAgentCanTakeNewWork(tenantId, a.id);
        usable.push(a.id);
      } catch {
        /* ish o'rnisiz agent */
      }
      if (usable.length === 3) break;
    }
    expect(usable.length, "test1 da ish o'rni bor 3 ta faol agent kerak").toBe(3);
    [originalAgent, otherAgent, thirdAgent] = usable;
    const c = await prisma.client.findFirstOrThrow({
      where: { tenant_id: tenantId, is_active: true, merged_into_client_id: null },
      select: { id: true },
      orderBy: { id: "desc" }
    });
    clientId = c.id;
    savedRows = (await prisma.clientAgentAssignment.findMany({
      where: { client_id: clientId }
    })) as unknown as Array<Record<string, unknown>>;
    await prisma.clientAgentAssignment.deleteMany({ where: { client_id: clientId } });
    await prisma.clientAgentAssignment.create({
      data: {
        tenant_id: tenantId,
        client_id: clientId,
        slot: 1,
        agent_id: originalAgent,
        visit_weekdays: [1, 3]
      }
    });
  }, 120_000);

  afterAll(async () => {
    if (clientId) {
      await prisma.clientAssignmentHistory.deleteMany({
        where: { tenant_id: tenantId, client_id: clientId }
      });
      await prisma.clientAgentAssignment.deleteMany({ where: { client_id: clientId } });
      for (const r of savedRows) {
        const { id: _id, created_at: _c, updated_at: _u, ...rest } = r;
        await prisma.clientAgentAssignment.create({
          data: rest as unknown as Prisma.ClientAgentAssignmentUncheckedCreateInput
        });
      }
      const s1 = savedRows.find((r) => r.slot === 1);
      await prisma.client.update({
        where: { id: clientId },
        data: { agent_id: (s1?.agent_id as number | null) ?? null }
      });
    }
    await app?.close();
  });

  it("o'zgarish tarixga yoziladi, tiklanadi; keyin o'zgargan bo'lsa tegilmaydi", async () => {
    const changed = await setAgent(otherAgent);
    expect(changed.body, JSON.stringify(changed.body)).toMatchObject({ updated: 1, failed: [] });

    const list = await api().get(
      `/clients/assignment-history?from=${today()}&to=${today()}&q=&agent_id=${originalAgent}&change=removed`
    );
    expect(list.status, JSON.stringify(list.body)).toBe(200);
    const row = list.body.items.find((i: { client_id: number }) => i.client_id === clientId);
    expect(row).toMatchObject({
      source: "group_processing",
      removed_agent_ids: [originalAgent],
      added_agent_ids: [otherAgent],
      approximate: false
    });
    expect(row.before[0]).toMatchObject({
      slot: 1,
      agent_id: originalAgent,
      visit_weekdays: [1, 3]
    });
    expect(list.body.summary.changes).toBeGreaterThanOrEqual(1);
    expect(list.body.facets.agents.map((a: { id: number }) => a.id)).toContain(originalAgent);

    const preview = await api().post("/clients/assignment-history/restore-preview", {
      history_ids: [row.id]
    });
    expect(preview.body.items).toEqual([
      expect.objectContaining({ client_id: clientId, status: "ok" })
    ]);
    const stillOther = await prisma.clientAgentAssignment.findUniqueOrThrow({
      where: { client_id_slot: { client_id: clientId, slot: 1 } }
    });
    expect(stillOther.agent_id, "preview hech narsa o'zgartirmaydi").toBe(otherAgent);

    const restored = await api().post("/clients/assignment-history/restore", {
      history_ids: [row.id]
    });
    expect(restored.body, JSON.stringify(restored.body)).toMatchObject({ restored: 1, skipped: 0 });
    const back = await prisma.clientAgentAssignment.findUniqueOrThrow({
      where: { client_id_slot: { client_id: clientId, slot: 1 } }
    });
    expect(back.agent_id).toBe(originalAgent);
    expect(back.visit_weekdays).toEqual([1, 3]);
    expect((await prisma.client.findUniqueOrThrow({ where: { id: clientId } })).agent_id).toBe(
      originalAgent
    );
    const restoreRow = await prisma.clientAssignmentHistory.findFirstOrThrow({
      where: { client_id: clientId, source: "restore" },
      orderBy: { id: "desc" }
    });
    expect(restoreRow.restore_of_id).toBe(row.id);

    await setAgent(thirdAgent);
    const again = await api().post("/clients/assignment-history/restore-preview", {
      history_ids: [row.id]
    });
    expect(again.body.items[0].status).toBe("changed_since");
  });

  it("holat o'zgarmasa tarixga yozilmaydi", async () => {
    const before = await prisma.clientAssignmentHistory.count({ where: { client_id: clientId } });
    const cur = await prisma.clientAgentAssignment.findUniqueOrThrow({
      where: { client_id_slot: { client_id: clientId, slot: 1 } }
    });
    await setAgent(cur.agent_id!);
    expect(await prisma.clientAssignmentHistory.count({ where: { client_id: clientId } })).toBe(
      before
    );
  });
});
