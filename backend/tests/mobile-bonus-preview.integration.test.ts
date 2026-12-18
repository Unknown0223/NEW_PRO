import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { buildApp } from "../src/app";
import { prisma } from "../src/config/database";
import { loginForIntegrationTest } from "./test-auth.helpers";

const app = buildApp();

describe("mobile bonus-preview", () => {
  beforeAll(async () => {
    await app.ready();
  });
  afterAll(async () => {
    await app.close();
  });

  it("agent POST bonus-preview returns 200", async () => {
    // agent — mobil-only rol: web-panel 403 emas bo'lishi uchun apk_version shart
    const login = await loginForIntegrationTest(app, {
      slug: "test1",
      login: "agent",
      password: "111111",
      apk_version: "3.1.0"
    });
    expect(login.status).toBe(200);
    const token = login.body.accessToken as string;

    // Precondition: sync agentga FAQAT unga bog'langan klientlarni qaytaradi.
    // Seed'da komanda klientlarni o'z agentlariga taqsimlagani uchun — bu yerda
    // test o'zi bitta klientni agentga bog'laydi (soni o'zgarmaydi, boshqa
    // testlar bog'lanishni tekshirmaydi).
    const tenant = await prisma.tenant.findUnique({ where: { slug: "test1" } });
    const agentUser = tenant
      ? await prisma.user.findFirst({
          where: { tenant_id: tenant.id, login: "agent" }
        })
      : null;
    if (tenant && agentUser) {
      const owned = await prisma.client.count({
        where: { tenant_id: tenant.id, agent_id: agentUser.id, merged_into_client_id: null }
      });
      if (owned === 0) {
        const donate = await prisma.client.findFirst({
          where: {
            tenant_id: tenant.id,
            merged_into_client_id: null,
            is_active: true
          },
          orderBy: { id: "asc" }
        });
        if (donate) {
          await prisma.client.update({
            where: { id: donate.id },
            data: { agent_id: agentUser.id }
          });
        }
      }
    }

    const sync = await request(app.server)
      .post("/api/test1/mobile/sync/full")
      .set("Authorization", `Bearer ${token}`)
      .send({});
    expect(sync.status).toBe(200);
    const clientId = sync.body.clients[0].id as number;

    const ctx = await request(app.server)
      .get(`/api/test1/mobile/orders/create-context?selected_client_id=${clientId}`)
      .set("Authorization", `Bearer ${token}`);
    expect(ctx.status).toBe(200);

    const warehouseId = ctx.body.warehouses[0].id as number;
    const priceType = ctx.body.price_types[0] as string;
    const ichimlik = (ctx.body.products as { id: number; category_name?: string | null }[]).filter(
      (p) => (p.category_name ?? "").toLowerCase().includes("ichimlik")
    );
    const items =
      ichimlik.length >= 2
        ? [
            { product_id: ichimlik[0]!.id, qty: 5 },
            { product_id: ichimlik[1]!.id, qty: 5 }
          ]
        : [{ product_id: (ctx.body.products[0] as { id: number }).id, qty: 14 }];

    const preview = await request(app.server)
      .post("/api/test1/mobile/orders/bonus-preview")
      .set("Authorization", `Bearer ${token}`)
      .send({
        client_id: clientId,
        warehouse_id: warehouseId,
        price_type: priceType,
        items
      });

    if (preview.status !== 200) {
      // eslint-disable-next-line no-console
      console.error("bonus-preview failed", preview.status, preview.body);
    }
    expect(preview.status).toBe(200);
    expect(preview.body).toHaveProperty("eligible_bonuses");

    const sixOne = (preview.body.eligible_bonuses as { name?: string; bonus_qty?: number }[]).find(
      (b) => b.name === "6+1 aksiya"
    );
    if (sixOne) {
      expect(sixOne.bonus_qty).toBeGreaterThan(0);
    }
  });
});
