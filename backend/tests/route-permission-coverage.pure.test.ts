import { describe, expect, it } from "vitest";
import { matchRule } from "../src/modules/access/route-permission-guard";

/** RBAC guard qamrovi — asosiy biznes API prefikslari. */
const COVERED_SAMPLES: Array<{ method: string; path: string; key: string }> = [
  { method: "GET", path: "/api/:slug/dashboard/sales/summary", key: "dashboard.prodazhi.view" },
  { method: "GET", path: "/api/:slug/reports/wdr/builder", key: "reports.konstruktor.view" },
  { method: "GET", path: "/api/:slug/reports/product-sales", key: "reports.prodazhi_tovarov.view" },
  { method: "GET", path: "/api/:slug/reports/p1", key: "reports.p1.view" },
  { method: "GET", path: "/api/:slug/reports/p1/export", key: "reports.p1.export" },
  { method: "GET", path: "/api/:slug/bonus-rules", key: "settings.bonusy.view" },
  { method: "GET", path: "/api/:slug/bonus-rules", key: "settings.skidki.view" },
  { method: "POST", path: "/api/:slug/bonus-rules", key: "settings.bonusy.create" },
  { method: "GET", path: "/api/:slug/refusals", key: "orders.otkazy.view" },
  { method: "GET", path: "/api/:slug/audit-events", key: "audit.log.view" },
  { method: "GET", path: "/api/:slug/access/users", key: "access.upravlenie.view" },
  { method: "PATCH", path: "/api/:slug/access/users/1", key: "access.upravlenie.update" },
  { method: "GET", path: "/api/:slug/territory", key: "settings.territoriya.view" },
  { method: "GET", path: "/api/:slug/sales-directions", key: "settings.napravlenie_torgovli.view" },
  { method: "GET", path: "/api/:slug/linkage", key: "clients.klient.view" },
  { method: "GET", path: "/api/:slug/gps-monitoring/employees", key: "gps.agenty.view" },
  { method: "GET", path: "/api/:slug/gps-monitoring/employees", key: "gps.dostavshchiki.view" },
  { method: "GET", path: "/api/:slug/tabel-audit", key: "audit.tabel.view" },
  { method: "POST", path: "/api/:slug/notifications", key: "staff.zadachi.update" },
  { method: "GET", path: "/api/:slug/orders/:id/approval", key: "orders.zakaz.view" },
  { method: "POST", path: "/api/:slug/orders/:id/approval/advance", key: "plans.ustanovka_planov.approve" },
  { method: "GET", path: "/api/:slug/plans/proposals/context", key: "plans.taklifiy_reja.view" },
  { method: "POST", path: "/api/:slug/plans/proposals", key: "plans.taklifiy_reja.update" },
  { method: "POST", path: "/api/:slug/plans/proposals/12/apply", key: "plans.taklifiy_reja.approve" },
  { method: "GET", path: "/api/:slug/plans/proposals/12/export", key: "plans.taklifiy_reja.export" },
  { method: "POST", path: "/api/:slug/agents/import.xlsx", key: "staff.agent.create" },
  { method: "GET", path: "/api/:slug/expeditors/import/template", key: "staff.ekspeditor.view" },
  { method: "POST", path: "/api/:slug/staff/import.xlsx", key: "staff.agent.create" },
  { method: "GET", path: "/api/:slug/clients/:id/photo-reports", key: "clients.foto.view" },
  { method: "GET", path: "/api/:slug/geo-boundaries", key: "settings.geo_granitsy.view" },
  { method: "GET", path: "/api/:slug/settings/mobile-app-release", key: "settings.mobile_app.view" },
  { method: "GET", path: "/api/:slug/settings/document-edit-lock", key: "settings.document_edit_lock.view" },
  { method: "GET", path: "/api/:slug/system-migration/inventory", key: "settings.system_migration.view" },
  { method: "GET", path: "/api/:slug/activity", key: "activity.history.view" },
  { method: "GET", path: "/api/:slug/price-matrix/lookup", key: "settings.tsena.view" },
  { method: "GET", path: "/api/:slug/price-matrix/product/:id", key: "settings.tsena.view" },
  { method: "GET", path: "/api/:slug/price-matrix/category/:id", key: "settings.tsena.view" },
  { method: "GET", path: "/api/:slug/catalog/brands", key: "settings.brend.view" },
  { method: "POST", path: "/api/:slug/catalog/brands", key: "settings.brend.create" },
  { method: "PUT", path: "/api/:slug/catalog/brands/:id", key: "settings.brend.update" },
  { method: "DELETE", path: "/api/:slug/catalog/brands/:id", key: "settings.brend.delete" },
  { method: "GET", path: "/api/:slug/catalog/segments", key: "settings.segment.view" },
  { method: "GET", path: "/api/:slug/catalog/product-groups", key: "settings.tovar.view" },
  { method: "GET", path: "/api/:slug/catalog/manufacturers", key: "settings.tovar.view" },
  { method: "GET", path: "/api/:slug/trade-directions", key: "settings.napravlenie_torgovli.view" },
  { method: "GET", path: "/api/:slug/sales-channels", key: "settings.kanal_sbyta.view" },
  { method: "GET", path: "/api/:slug/kpi-groups", key: "settings.napravlenie_torgovli.view" },
  { method: "GET", path: "/api/:slug/product-categories", key: "settings.kategoriya_tovara.view" },
  { method: "GET", path: "/api/:slug/product-categories", key: "warehouse.peremeshchenie.view" },
  { method: "GET", path: "/api/:slug/product-categories", key: "settings.tsena.view" },
  { method: "GET", path: "/api/:slug/product-categories", key: "warehouse.peremeshchenie_filial.view" },
  { method: "GET", path: "/api/:slug/sales-channels", key: "settings.initial_setup.view" },
  { method: "GET", path: "/api/:slug/price-types", key: "settings.tip_tseny.view" },
  { method: "GET", path: "/api/:slug/price-types", key: "work_slots.raboche_mesto.view" },
  { method: "GET", path: "/api/:slug/trade-directions", key: "staff.ekspeditor.view" },
  { method: "GET", path: "/api/:slug/products/prices/matrix", key: "settings.tsena.view" },
  { method: "GET", path: "/api/:slug/finance/price-overview", key: "settings.tsena.view" },
  { method: "GET", path: "/api/:slug/agents", key: "staff.agent.view" },
  { method: "GET", path: "/api/:slug/agents", key: "work_slots.raboche_mesto.view" },
  { method: "GET", path: "/api/:slug/expeditors", key: "invoices.sborochnye.view" },
  { method: "GET", path: "/api/:slug/supervisors", key: "cash.balansy_klientov.view" },
  { method: "POST", path: "/api/:slug/staff/expeditors/1/share-partners", key: "staff.ekspeditor.update" },
  { method: "DELETE", path: "/api/:slug/staff/expeditors/1/share-partners/2", key: "staff.ekspeditor.update" }
];

describe("route-permission-guard coverage", () => {
  for (const sample of COVERED_SAMPLES) {
    it(`${sample.method} ${sample.path} → ${sample.key}`, () => {
      const rule = matchRule(sample.method, sample.path);
      expect(rule).not.toBeNull();
      expect(rule!.anyOf).toContain(sample.key);
    });
  }

  it("auth va health marshrutlari qoida talab qilmaydi", () => {
    expect(matchRule("POST", "/api/auth/login")).toBeNull();
    expect(matchRule("GET", "/health")).toBeNull();
    expect(matchRule("GET", "/api/:slug/access/me-permissions")).toBeNull();
    expect(matchRule("POST", "/api/telegram-bot/staff/lookup")).toBeNull();
    expect(matchRule("POST", "/api/telegram-bot/staff/register")).toBeNull();
    expect(matchRule("POST", "/api/telegram-bot/staff/intake-scope")).toBeNull();
  });

  it("mobil API veb CRUD kalitlarini talab qilmaydi", () => {
    expect(matchRule("GET", "/api/:slug/mobile/clients/:id/photo-reports")).toBeNull();
    expect(matchRule("POST", "/api/:slug/mobile/clients/:id/photo-reports")).toBeNull();
    expect(matchRule("GET", "/api/test1/mobile/clients/55/photo-reports")).toBeNull();
    expect(matchRule("GET", "/api/:slug/mobile/sync/full")).toBeNull();
    expect(matchRule("GET", "/api/:slug/clients/:id/photo-reports")?.anyOf).toContain("clients.foto.view");
  });
});
