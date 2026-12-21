/**
 * Eski (legacy) tekis kalitlarni yangi strukturali `<module>.<section>.<action>`
 * kalitlarga moslashtirish jadvali.
 *
 * Migratsiya skripti (`scripts/migrate-permissions-to-crud.ts`) shu yordamda
 * eski role/user biriktirishlarni yangi kalitlarga ko'chiradi. Mapping
 * NON-DESTRUCTIVE: eski kalitlar saqlanadi, yangilari qo'shiladi.
 */
import type { PermissionAction } from "./permission-model";
import { extractAction } from "./permission-model";
import { REPORT_GROUP_VIEW_PERMISSIONS } from "../reports/report-permissions";

/** Oxirgi segment / butun kalitdagi verb naqshlari → amal tipi. */
const ACTION_PATTERNS: { re: RegExp; action: PermissionAction }[] = [
  // delete oldin tekshiriladi (udalit/udalenie)
  { re: /(udalit|udalenie|udalyon)/, action: "delete" },
  { re: /(deaktiv)/, action: "deactivate" },
  { re: /(aktiv)/, action: "activate" },
  { re: /(import)/, action: "import" },
  { re: /(skachat|excel|eksport|raspechat|pechat|vygruz)/, action: "copy" },
  { re: /(sozdat|sozdanie|dobavit|dobavlenie|generatsiya)/, action: "create" },
  { re: /(izmenit|izmenenie|redaktirovanie|sohranit|sohranenie|sohran|ustanovit)/, action: "update" },
  { re: /(podtverdit|podtverzhdenie|otmenit|otmena|status|otpravit_na_utverzhdenie|sborka|proverka|sformirovat|zakryt|izyatie|zavershit|zavershenie)/, action: "status" },
  { re: /(odobreno|utverzh)/, action: "approve" },
  { re: /(prikrepit|otkrepit|privyazk|prikrepite)/, action: "assign" },
  { re: /(peremeshch)/, action: "transfer" },
  // istoriya → history (view emas) — history tugmalari view bilan ochilmasin
  { re: /(istoriya)/, action: "history" },
  { re: /(spisok|prosmotr|detal|detali|spisok_aktivnyh|rezultat|posmotret|otchet|otchyot|dnevnoy|dostup)/, action: "view" }
];

/** Eski `module.section` → yangi `module.section` slug aliaslari. */
const SECTION_ALIAS: Record<string, string> = {
  // orders
  "orders.zakaz": "orders.zakaz",
  "orders.status": "orders.status",
  "orders.usloviya_ogranicheniya_zakaza": "orders.usloviya_ogranicheniya",
  "orders.predlozhenie_dlya_sozdaniya_zakaza": "orders.predlozhenie",
  "orders.drugie_operytsii": "orders.drugie_operacii",
  // clients (top-level → klient)
  "clients": "clients.klient",
  "clients.profil_klienta": "clients.profil",
  "clients.qr_kody_klientov": "clients.klient",
  "clients.oborudovanie": "clients.oborudovanie",
  "clients.obedinenye": "clients.obedinenie",
  "clients.otchety": "clients.otchety",
  // invoices
  "invoices.sborochnye_nakladnye": "invoices.sborochnye",
  "invoices.otgruzochnye_nakladnye": "invoices.otgruzochnye",
  "invoices.vozvratnye_nakladnye": "invoices.vozvratnye",
  // cash
  "cash.oplaty_klientov": "cash.oplaty_klientov",
  "cash.rashody_klienta": "cash.rashody_klienta",
  "cash.nachalnye_balansy_klientov": "cash.nachalnye_balansy",
  "cash.balansy_klientov": "cash.balansy_klientov",
  "cash.balansy": "cash.balansy_klientov",
  "cash.otchety": "cash.otchety",
  "cash": "cash.kassa",
  "cash.kurs_valyuty": "cash.kurs_valyuty",
  "cash.prihody": "cash.prihody",
  "cash.zayavki_na_oplatu": "cash.zayavki_na_oplatu",
  "cash.dolgi_ekspeditora": "cash.dolgi_ekspeditora",
  // warehouse
  "warehouse.postuplenie_sklada": "warehouse.postuplenie",
  "warehouse.ostatki_tovarov": "warehouse.ostatki",
  // suppliers
  "suppliers": "suppliers.postavshchik",
  "suppliers.oplaty_postavshchikam": "suppliers.oplaty",
  "suppliers.nachalnye_balansy_postavshchikov": "suppliers.balansy",
  // plans
  "plans.nastroyka_utverzhdayushchih": "plans.nastroyka_utverzhdayushchih",
  "plans.ustanovka_planov": "plans.ustanovka_planov",
  "plans.otchety": "reports.prodazhi_tovarov",
  "plans.otchety.konstruktor_otchetov": "reports.konstruktor.view",
  "plans.otchety.sozdat_publichnuyu_konfiguratsiyu": "reports.konstruktor.create",
  "plans.otchety.excel_eksport": "reports.konstruktor.export",
  // staff
  "staff.agent": "staff.agent",
  "staff.ekspeditor": "staff.ekspeditor",
  "staff.supervayzer": "staff.supervayzer",
  "staff.inkassator": "staff.inkassator",
  "staff.auditor": "staff.auditor",
  "staff.nastroyki_audita": "staff.nastroyki_audita",
  "staff.sotrudniki": "staff.sotrudniki",
  "staff.partnyory": "staff.partnery",
  "staff.kpi": "staff.kpi",
  "staff.zarplaty": "staff.zarplaty",
  "staff.rabochie_dni": "staff.rabochie_dni",
  "staff.tabel": "staff.tabel",
  "staff.zadachi": "staff.zadachi",
  // gps
  "gps": "gps.agenty"
};

/** Dashboard — har bir kalit alohida view bo'lim. */
const DASHBOARD_MAP: Record<string, string> = {
  "dashboard.prodazhi": "dashboard.prodazhi.view",
  "dashboard.finansy": "dashboard.finansy.view",
  "dashboard.supervayzer": "dashboard.supervayzer.view",
  "dashboard.plan_fakt": "dashboard.plan_fakt.view"
};

/** Structured → legacy (Access UI structured deny must also drop legacy API keys). */
const DASHBOARD_STRUCTURED_TO_LEGACY: Record<string, string> = Object.fromEntries(
  Object.entries(DASHBOARD_MAP).map(([legacy, structured]) => [structured, legacy])
);

/** Modul-level `module.view` ↔ asosiy section `.view` (nav OR-gate uchun). */
const MODULE_VIEW_COMPANIONS: Record<string, string[]> = {
  "orders.view": ["orders.zakaz.view"],
  "orders.zakaz.view": ["orders.view"],
  "clients.view": ["clients.klient.view"],
  "clients.klient.view": ["clients.view"],
  "suppliers.view": ["suppliers.postavshchik.view"],
  "suppliers.postavshchik.view": ["suppliers.view"],
  "cash.view": ["cash.kassa.view"],
  "cash.kassa.view": ["cash.view"],
  "cash.nachalnye_balansy.view": ["cash.nachalnye_balansy_klientov.view"],
  "cash.nachalnye_balansy_klientov.view": ["cash.nachalnye_balansy.view"],
  "cash.balansy_klientov.view": ["cash.balansy.view"],
  "cash.balansy.view": ["cash.balansy_klientov.view"],
  "reports.view": [...REPORT_GROUP_VIEW_PERMISSIONS],
  "reports.konstruktor.view": ["reports.view", "pivot.otchety.view"],
  "pivot.view": ["pivot.otchety.view", "reports.konstruktor.view"],
  "pivot.otchety.view": ["pivot.view", "reports.konstruktor.view"],
  "warehouse.view": ["warehouse.ostatki.view", "warehouse.ostatki_tovarov.view"],
  "warehouse.ostatki.view": ["warehouse.view", "warehouse.ostatki_tovarov.view"],
  "warehouse.ostatki_tovarov.view": ["warehouse.ostatki.view", "warehouse.view"]
};

let explicitReverseCache: Map<string, string[]> | null = null;

function reverseExplicitMap(): Map<string, string[]> {
  if (explicitReverseCache) return explicitReverseCache;
  const m = new Map<string, string[]>();
  for (const [legacy, structured] of Object.entries(EXPLICIT_MAP)) {
    const arr = m.get(structured) ?? [];
    arr.push(legacy);
    m.set(structured, arr);
  }
  explicitReverseCache = m;
  return m;
}

/**
 * Access patch / resolve: bitta kalit → juftliklar (legacy ↔ structured, modul.view).
 * Admin «Снять» / «Дополнительно» allow: orphan juftliklar me-permissions / navda
 * qolmasin yoki yo‘qolmasin (deny bilan simmetrik).
 *
 * Muhim: allaqachon strukturali `module.section.action` kalitlarga
 * `mapLegacyKeyToStructured` qo‘llanmaydi — aks holda `staff.agent.activate`
 * noto‘g‘ri `staff.agent.view` ga aylanib, deny view ni «yutib yuboradi».
 */
export function expandPermissionKeyAliases(keys: readonly string[]): string[] {
  const out = new Set<string>();
  let touchesDashboard = false;
  const rev = reverseExplicitMap();

  for (const raw of keys) {
    const key = raw.trim();
    if (!key) continue;
    out.add(key);

    const structuredDash = DASHBOARD_MAP[key];
    if (structuredDash) out.add(structuredDash);
    const legacyDash = DASHBOARD_STRUCTURED_TO_LEGACY[key];
    if (legacyDash) out.add(legacyDash);
    // Faqat aniq dashboard.view / bare dashboard — section view siblinglarni bog‘lamaydi.
    if (key === "dashboard.view" || key === "dashboard") touchesDashboard = true;

    const mapped = EXPLICIT_MAP[key];
    if (mapped) out.add(mapped);
    for (const legacy of rev.get(key) ?? []) out.add(legacy);

    // Legacy leaf (`staff.agent.spisok_agentov`) → structured (`staff.agent.view`).
    // Structured CRUD kalitlarga heuristika qo‘llanmaydi.
    if (!extractAction(key)) {
      const heur = mapLegacyKeyToStructured(key);
      if (heur) {
        out.add(heur);
        for (const companion of MODULE_VIEW_COMPANIONS[heur] ?? []) out.add(companion);
        for (const legacy of rev.get(heur) ?? []) out.add(legacy);
      }
    }

    for (const companion of MODULE_VIEW_COMPANIONS[key] ?? []) out.add(companion);
  }
  if (touchesDashboard) out.add("dashboard.view");
  return [...out];
}

/** To'g'ridan-to'g'ri (qo'lda) moslashtirishlar — heuristika noto'g'ri ishlaganda. */
export const EXPLICIT_MAP: Record<string, string> = {
  ...DASHBOARD_MAP,
  "orders.create": "orders.sozdanie.create",
  "orders.zakaz.spisok_zakazov": "orders.zakaz.view",
  "orders.zakaz.prosmotr_zakaza": "orders.zakaz.view",
  "orders.zakaz.sozdanie_zakaza": "orders.sozdanie.create",
  "orders.vozvrat.sozdat_vozvrat_s_polki": "orders.vozvrat_polki.create",
  "orders.vozvrat.vozvrat_tary": "orders.vozvrat_polki.create",
  "orders.vozvrat.sozdat_vozvrat_s_polki_po_nomeru_zakaza": "orders.vozvrat_po_zakazu.create",
  "orders.vozvrat.chastichnyy_vozvrat": "orders.vozvrat_po_zakazu.create",
  "orders.vozvrat.izmenit_vozvrat_s_polki": "invoices.vozvratnye.approve",
  "orders.vozvrat.izmenit_vozvrat_s_polki_po_nomeru_zakaza": "invoices.vozvratnye.approve",
  "orders.obmen_i_otkaz.sozdat_obmen": "orders.obmen.create",
  "orders.obmen_i_otkaz.izmenit_obmen": "orders.zakaz.update",
  "orders.obmen_i_otkaz.prosmotr_otkazov": "orders.otkazy.view",
  "orders.status.izmenit_status_na_podtverzhden_k_otgruzke": "orders.status_confirmed.status",
  "orders.status.izmenit_status_na_otgruzhen": "orders.status_delivering.status",
  "orders.status.izmenit_status_na_dostavlen": "orders.status_delivered.status",
  "orders.status.izmenit_status_na_v_protsesse_vozvrata": "orders.status_returned.status",
  "orders.status.podtverdit_vozvrat": "orders.status_returned.status",
  "orders.status.podtverdit_chastichnyy_vozvrat": "orders.status_returned.status",
  "orders.status.izmenit_status_na_otmenen": "orders.status_cancelled.status",
  "orders.status.otmenit_status_ozhidanie_vozvrata": "orders.status_revert.status",
  "orders.status.izmenit_datu_vozvrata": "orders.status_date.update",
  "orders.status.izmenit_datu_dostavki": "orders.status_date.update",
  "finance.obzor.view": "dashboard.finansy.view",
  // Nakladnoy chop/Excel: bulk `/orders/bulk/nakladnoy*` yagona `orders.zakaz.copy` bilan himoyalangan.
  "orders.drugie_operytsii.pechat_nakladnyh": "orders.zakaz.copy",
  "invoices.sborochnye_nakladnye.sborochnyy_nakladnoy_skachat_excel": "orders.zakaz.copy",
  "invoices.otgruzochnye_nakladnye.otgruzochnyy_nakladnoy_skachat_excel_217": "orders.zakaz.copy",
  "invoices.otgruzochnye_nakladnye.otgruzochnyy_nakladnoy_skachat_excel_520": "orders.zakaz.copy",
  // Qaytarishni qabul qilish (`POST /returns/daily-waybills/.../accept`) — `invoices.vozvratnye.approve`.
  "invoices.vozvratnye_nakladnye.vozvrat_nakladnoy_podtverzhdenie": "invoices.vozvratnye.approve",
  "orders.drugie_operytsii.prihod_v_kassu": "orders.drugie_operacii.update",
  "orders.drugie_operytsii.izmenit_konsignatsiyu": "orders.drugie_operacii.update",
  "clients.spisok_klientov": "clients.klient.view",
  "clients.prosmotr_profilya_klienta": "clients.klient.view",
  "clients.dobavlenie_klienta": "clients.klient.create",
  "clients.import_fayla_excel_klient": "clients.klient.import",
  "clients.obnovlenie_klientov_s_excel": "clients.klient.import",
  "clients.klienty_na_karte": "clients.karta.view",
  "clients.izmenenie_gruppovye_obrabotki_rasp_klientov_po_kategoriyam_i_territoriyam": "clients.gr_territoriya.update",
  "clients.izmenenie_gruppovye_obrabotki_zakaz_pri_nalichii_dolga": "clients.gr_dolg.update",
  "clients.izmenenie_gruppovye_obrabotki_zakaz_s_konsignatsiey_pri_nalichii_dolga": "clients.gr_dolg.update",
  "clients.izmenenie_gruppovye_obrabotki_prikrepit_tip_tseny": "clients.gr_tip_tseny.update",
  "clients.izmenenie_gruppovye_obrabotki_kanal_sbyta": "clients.gr_kanal.update",
  "clients.izmenenie_gruppovye_obrabotki_prikrepit_otkrepit_agentov": "clients.gr_komanda.update",
  "clients.izmenenie_gruppovye_obrabotki_prikrepit_otkrepit_ekspeditor": "clients.gr_komanda.update",
  "clients.otchety.otchet_ostatki": "clients.ostatki_tt.view",
  "clients.oborudovanie.dobavit_oborudovanie": "clients.oborudovanie.create",
  "clients.oborudovanie.izyatie": "clients.oborudovanie.delete",
  "clients.oborudovanie.udalit_oborudovanie": "clients.oborudovanie.delete",
  "clients.oborudovanie.istoriya_peremeshcheniy": "clients.oborudovanie.view",
  "clients.obedinenye.dublirovanie_spisok_poiska_dublikatov": "clients.obedinenie.view",
  "clients.obedinenye.dublirovanie_spisok_sohranyonnyh_dublikatov": "clients.obedinenie.view",
  "clients.obedinenye.dublirovanie_obedinenye": "clients.obedinenie.update",
  "clients.obedinenye.dublirovanie_spisok_obedinyonnyh_dublikatov": "clients.obedinenie.history",
  "warehouse.postuplenie_sklada.spisok_postuplenii": "warehouse.postuplenie.view",
  "settings.tovar_spisok": "settings.tovar.view",
  "settings.tovar_sozdat": "settings.tovar.create",
  "settings.tovar_izmenit": "settings.tovar.update",
  "settings.tsena_spisok": "settings.tsena.view",
  "settings.kategoriya_tovara": "settings.kategoriya_tovara.view",
  "suppliers.spisok_postavshchikov": "suppliers.postavshchik.view",
  "suppliers.prosmotr_detal_postavshchikov": "suppliers.postavshchik.view",
  "suppliers.sozdanie_postavshchikov": "suppliers.postavshchik.create",
  "suppliers.izmenenie_postavshchikov": "suppliers.postavshchik.update",
  "suppliers.udalenie_postavshchikov": "suppliers.postavshchik.delete",
  "cash.spisok_kassy": "cash.kassa.view",
  "cash.zakryt_kassu": "cash.kassa.status",
  // Balanslar avval «Отчеты» ostida edi — endi alohida section.
  "cash.otchety.spisok_balansy_klientov": "cash.balansy_klientov.view",
  "cash.otchety.detal_balans_klienta": "cash.balansy_klientov.view",
  "cash.otchety.spisok_balansy_klientov_po_konsignatsii": "cash.balansy_klientov.view",
  "cash.otchety.detal_balans_klienta_po_konsignatsii": "cash.balansy_klientov.view",
  "cash.balansy.view": "cash.balansy_klientov.view",
  "gps.dostup_k_gps": "gps.agenty.view",
  "gps.planiruemaya_posledovatelnost_vizita_sotrudnikov_izmenenie": "gps.marshrut.update",
  "access.manage": "access.manage"
};

function detectAction(s: string): PermissionAction {
  for (const { re, action } of ACTION_PATTERNS) {
    if (re.test(s)) return action;
  }
  return "view";
}

/**
 * Eski kalitni yangi strukturali kalitga moslashtiradi.
 * Topa olmasa `null` qaytaradi (legacy kalit o'z holicha qoladi).
 */
export function mapLegacyKeyToStructured(oldKey: string): string | null {
  if (EXPLICIT_MAP[oldKey]) return EXPLICIT_MAP[oldKey];

  const parts = oldKey.split(".");
  if (parts.length < 2) return null;
  const module = parts[0];

  // section: oxirgi segment "leaf", undan oldingilari section yo'li
  const leaf = parts[parts.length - 1];
  const sectionPath = parts.slice(0, -1).join("."); // module.section yoki module

  let newModuleSection = SECTION_ALIAS[sectionPath];
  if (!newModuleSection && parts.length === 2) {
    // module.leaf (top-level operatsiya) — module bo'yicha alias
    newModuleSection = SECTION_ALIAS[module];
  }
  if (!newModuleSection) return null;

  const action = detectAction(leaf || sectionPath);
  return `${newModuleSection}.${action}`;
}
