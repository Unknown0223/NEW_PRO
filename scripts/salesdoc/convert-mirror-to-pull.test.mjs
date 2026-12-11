import assert from "node:assert/strict";
import test from "node:test";
import {
  buildStaffFromCatalog,
  buildSaleLinesByMonth,
  buildClientsRows
} from "./convert-mirror-to-pull.mjs";

test("staff faqat agent + superviser, expeditor yoq", () => {
  const staff = buildStaffFromCatalog({
    agents: [{ id: "d0_1", name: "A", custom_id: "X", active: true }],
    expeditors: [{ id: "d0_9", name: "E" }],
    supervisers: [{ id: "d0_2", name: "S", custom_id: "Y", agents: "d0_1" }],
    users: [{ id: "d0_3", name: "U" }]
  });
  assert.equal(staff.agents.length, 1);
  assert.equal(staff.supervisors.length, 1);
  assert.equal(staff.expeditors.length, 0);
  assert.equal(staff.users.length, 0);
});

test("sale-lines oy boyicha yigiladi", () => {
  const months = buildSaleLinesByMonth(
    [
      {
        id: "d0_1",
        client_id: "c1",
        agent_id: "a1",
        price_type_id: "p1",
        warehouse_id: "w1",
        status: "5",
        date: "2026-03-10 10:00:00",
        date_load: "2026-03-10 09:00:00",
        date_delivered: "2026-03-11 12:00:00",
        expeditor_id: null,
        comment: null
      }
    ],
    [{ order_id: "d0_1", product_id: "pr1", count: "2", summa: "100", discount: "0", comment: null }],
    "f1"
  );
  assert.equal(months.size, 1);
  const rows = months.get("2026-03-01");
  assert.ok(rows);
  assert.equal(rows.length, 2);
  assert.equal(rows[1][1], "d0_1");
  assert.equal(rows[1][8], "c1");
});

test("clients agent kodini catalogdan oladi", () => {
  const { rows } = buildClientsRows(
    "Andijon",
    [{ clientId: "c1", clientName: "M", agent: "Ali(Вт)", active: "Y", city: "X", address: "Y" }],
    { agents: [{ id: "d0_1", name: "Ali", custom_id: "PMAND001" }] }
  );
  assert.equal(rows[0][5], "PMAND001");
  assert.equal(rows[0][6], "Ali");
});
