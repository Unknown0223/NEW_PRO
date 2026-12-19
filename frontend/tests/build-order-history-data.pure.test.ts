import { describe, expect, it } from "vitest";
import {
  buildOrderVersions,
  orderHistoryAuditMeta
} from "@/components/orders/order-history/build-order-history-data";
import type { OrderDetailRow } from "@/components/orders/order-detail-view";

function baseOrder(over: Partial<OrderDetailRow> = {}): OrderDetailRow {
  return {
    id: 1,
    number: "1",
    status: "confirmed",
    created_at: "2026-12-01T05:00:00.000Z",
    client_id: 10,
    client_code: "C1",
    client_name: "Client",
    agent_id: null,
    agent_code: null,
    agent_name: null,
    agent_display: null,
    created_by: "Creator User",
    created_by_role: "agent",
    qty: "1",
    total_sum: "1000",
    items: [],
    status_logs: [
      {
        id: 1,
        from_status: "new",
        to_status: "confirmed",
        user_login: "editor1",
        user_name: "Editor One",
        created_at: "2026-12-01T05:01:00.000Z",
        superseded_at: null
      }
    ],
    change_logs: [],
    ...over
  } as OrderDetailRow;
}

describe("buildOrderVersions create vs edit", () => {
  it("birinchi ustun: faqat Кто создал, Кто изменил bo‘sh", () => {
    const versions = buildOrderVersions(baseOrder());
    expect(versions[0]?.createdBy).toContain("Creator User");
    expect(versions[0]?.updatedBy).toBe("");
  });

  it("status o‘zgarish ustuni: faqat Кто изменил — Ism (login)", () => {
    const versions = buildOrderVersions(baseOrder());
    expect(versions.length).toBeGreaterThanOrEqual(2);
    expect(versions[1]?.createdBy).toBe("");
    expect(versions[1]?.updatedBy).toBe("Editor One (editor1)");
  });

  it("audit meta: изменил — oxirgi o‘zgartiruvchi, yaratuvchi emas", () => {
    const data = baseOrder();
    const versions = buildOrderVersions(data);
    const meta = orderHistoryAuditMeta(versions, data);
    expect(meta.createdBy).toContain("Creator User");
    expect(meta.updatedBy).toBe("Editor One (editor1)");
  });
});
