import { afterEach, describe, expect, it, vi } from "vitest";
import { buildResTeams } from "../src/modules/payroll/res-report/res-report.teams";
import type { ResRawBundle } from "../src/modules/payroll/res-report/res-report.queries";
import { DEFAULT_RES_TELEGRAM_SETTINGS } from "../src/modules/payroll/res-report/res-report.settings.pure";
import type { ResSummaryMetrics } from "../src/modules/payroll/res-report/res-report.types";

const mockedSettings = {
  getResTelegramSettingsRaw: vi.fn(),
  effectiveBotToken: vi.fn((s: { botToken: string }) => s.botToken || "FALLBACK:TOKEN"),
  effectiveChatId: vi.fn((s: { chatId: string }, o?: string) => o || s.chatId),
  recordResSendOutcome: vi.fn(async () => undefined),
  listTenantsForResCron: vi.fn(),
  resolveResPublicOrigins: vi.fn(() => ({ appOrigin: "", apiOrigin: "" })),
  resShareSigningSecret: vi.fn(() => "test-res-report-share-secret-0123456789")
};
const mockedCronLock = {
  withCronLock: vi.fn(async (_n: string, _t: number, fn: () => Promise<void>) => fn())
};
const mockedAudit = { appendTenantAuditEvent: vi.fn(async () => undefined), AuditEntityType: { payroll: "payroll" } };
const mockedXlsx = { generateResReportForTenant: vi.fn() };
const mockedTgApi = {
  TgApiError: class extends Error {
    constructor(m: string, readonly code: number, readonly description: string) {
      super(m);
    }
  }
};

vi.mock("../src/config/logger", () => ({ logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() } }));
vi.mock("../src/lib/cron-redis-lock", () => mockedCronLock);
vi.mock("../src/lib/tenant-audit", () => mockedAudit);
vi.mock("../src/modules/tg-app/tg-api", () => mockedTgApi);
vi.mock("../src/modules/payroll/res-report/res-report.settings", () => mockedSettings);
vi.mock("../src/modules/payroll/res-report/res-report.xlsx", () => mockedXlsx);

const sampleSummary: ResSummaryMetrics = {
  year: 2026, month: 11, sheetName: "NOYABR_2026", reportDateYmd: "2026-11-20",
  planWorkDays: 25, elapsedWorkDays: 17, teamCount: 2, agentCount: 5, vacantCount: 1,
  totalPlan: 100_000_000, totalOrders: 82_000_000, totalReturns: 2_000_000, totalFact: 80_000_000,
  factPct: 0.8, totalKirim: 50_000_000, totalPayroll: 20_000_000, totalDeliveryPayroll: 5_000_000,
  totalDebt: 12_000_000, dailySales: 4_000_000, dailyProgramCash: 3_000_000, dailyCashDesk: 2_800_000,
  salesRowCount: 100, paymentRowCount: 40
};

describe("res-report teams builder & Telegram delivery", () => {
  afterEach(() => {
    vi.clearAllMocks();
    vi.unstubAllGlobals();
  });

  it("groups supervisor slots, vacant slots, expeditors, and loose agents", () => {
    const bundle = {
      users: [
        { id: 1, name: "Ali", first_name: "Ali", last_name: "Valiyev", code: "AG1", role: "agent", position: null, branch: "Andijon", trade_direction_id: null, supervisor_user_id: null, is_active: true, hired_at: null, dismissed_at: null, warehouse_id: null },
        { id: 2, name: "Svr", first_name: "Sardor", last_name: "Karimov", code: "SV1", role: "supervisor", position: null, branch: "Andijon", trade_direction_id: null, supervisor_user_id: null, is_active: true, hired_at: null, dismissed_at: null, warehouse_id: null },
        { id: 3, name: "Exp", first_name: "Olim", last_name: "DS", code: "DS1", role: "expeditor", position: null, branch: "Andijon", trade_direction_id: null, supervisor_user_id: null, is_active: true, hired_at: null, dismissed_at: null, warehouse_id: null },
        { id: 4, name: "Loose", first_name: "NoSvr", last_name: "Agent", code: "AG2", role: "agent", position: null, branch: "Buxoro", trade_direction_id: null, supervisor_user_id: null, is_active: true, hired_at: null, dismissed_at: null, warehouse_id: null }
      ],
      slots: [
        { id: 10, slot_code: "PMAND002", label: "Zone A", slot_type: "agent", branch_code: "Andijon", is_active: true, sort_order: 1, supervisor_user_id: null, supervisee_agent_slot_ids: [], warehouse_id: null },
        { id: 11, slot_code: "PMAND003", label: "Zone B", slot_type: "agent", branch_code: "Andijon", is_active: true, sort_order: 2, supervisor_user_id: null, supervisee_agent_slot_ids: [], warehouse_id: null },
        { id: 20, slot_code: "PMAND001", label: "SVR", slot_type: "supervisor", branch_code: "Andijon", is_active: true, sort_order: 0, supervisor_user_id: null, supervisee_agent_slot_ids: [10, 11], warehouse_id: null }
      ],
      plans: [{ id: 1, kpi_group_id: 100, targets: [{ user_id: 1, work_slot_id: 10, cost: 15_000_000 }] }],
      payrollItems: [
        { id: 1, name: "Дорожные", code: null },
        { id: 2, name: "Доп бонус", code: null }
      ],
      roleConfigs: [
        { role: "agent", base_amount: 2_000_000, item_amounts: { "1": 1_000_000 } },
        { role: "expeditor", base_amount: 2_500_000, item_amounts: { "1": 2_000_000 } }
      ],
      empConfigs: [{ user_id: 1, base_amount: null, item_amounts: { "kpi:100": 1_800_000 } }],
      gridSnaps: [],
      payrollRecords: [{ user_id: 1, lines: [{ item_id: 2, amount: 250_000, source: "manual", is_manual_override: true }] }],
      clientAssigns: [{ agent_id: 1, expeditor_user_id: 3 }],
      okbRows: [{ agent_id: 1, cnt: BigInt(42) }]
    } as unknown as ResRawBundle;

    const teams = buildResTeams({
      bundle, year: 2026, month: 11,
      range: { from: new Date("2026-11-01T00:00:00Z"), to: new Date("2026-12-01T00:00:00Z") },
      includeVacant: true,
      userById: new Map(bundle.users.map((u) => [u.id, u])),
      slotById: new Map(bundle.slots.map((s) => [s.id, s])),
      holderBySlot: new Map([[10, 1], [20, 2]]),
      slotByUser: new Map([[1, 10], [2, 20]]),
      groupNameById: new Map([[100, "Помпи ЛП (kPl-1)"]]),
      groupsForAgent: (uid) => (uid === 1 ? [100] : []),
      whToBranch: new Map(),
      regionLookup: new Map([["andijon", "Vodiy"], ["buxoro", "Voha"]]),
      canonBranch: (...r) => r.find((x) => x)?.trim() || "Без филиала",
      codeOfUser: (u, sc) => sc || u?.code || "",
      attendanceMap: new Map([[1, { daily: new Array(31).fill(null), worked: 22 }], [3, { daily: new Array(31).fill(null), worked: 20 }]]),
      relevantUsers: bundle.users
    });

    expect(teams).toHaveLength(2);
    const and = teams.find((t) => t.branch === "Andijon")!;
    expect(and.agents).toHaveLength(2);
    expect(and.agents[0]!.code).toBe("PMAND002");
    expect(and.agents[0]!.grid.fix).toBe(2_000_000);
    expect(and.agents[0]!.grid.road).toBe(1_000_000);
    expect(and.agents[0]!.grid.kpi[0]).toBe(1_800_000);
    expect(and.agents[0]!.kpiPlans[0]).toBe(15_000_000);
    expect(and.agents[0]!.manual.dopBonus).toBe(250_000);
    expect(and.agents[0]!.okb).toBe(42);
    expect(and.agents[0]!.expeditor?.name).toBe("DS Olim");
    expect(and.agents[1]!.isVacant).toBe(true);
    expect(and.agents[1]!.fullName).toContain("Vakant");
    expect(and.supervisor.fullName).toBe("Karimov Sardor");

    const bux = teams.find((t) => t.branch === "Buxoro")!;
    expect(bux.region).toBe("Voha");
    expect(bux.agents).toHaveLength(1);
    expect(bux.supervisor.fullName).toContain("Vakant СВР");
  });

  it("keeps only employees whose slot started in the report month", () => {
    const users = [
      { id: 1, name: "New", first_name: "Yangi", last_name: "Agent", code: "NEW1", role: "agent", position: null, branch: "Andijon", trade_direction_id: null, supervisor_user_id: 2, is_active: true, hired_at: new Date("2026-08-01T00:00:00Z"), dismissed_at: null, warehouse_id: null },
      { id: 2, name: "OldSvr", first_name: "Eski", last_name: "Svr", code: "SV0", role: "supervisor", position: null, branch: "Andijon", trade_direction_id: null, supervisor_user_id: null, is_active: true, hired_at: new Date("2026-08-01T00:00:00Z"), dismissed_at: null, warehouse_id: null },
      { id: 3, name: "Old", first_name: "Eski", last_name: "Agent", code: "OLD1", role: "agent", position: null, branch: "Andijon", trade_direction_id: null, supervisor_user_id: 2, is_active: true, hired_at: null, dismissed_at: null, warehouse_id: null }
    ];
    const slots = [
      { id: 10, slot_code: "PMNEW", label: "Yangi", slot_type: "agent", branch_code: "Andijon", is_active: true, sort_order: 1, supervisor_user_id: 2, supervisee_agent_slot_ids: [], warehouse_id: null },
      { id: 11, slot_code: "PMOLD", label: "Eski", slot_type: "agent", branch_code: "Andijon", is_active: true, sort_order: 2, supervisor_user_id: 2, supervisee_agent_slot_ids: [], warehouse_id: null },
      { id: 20, slot_code: "PMSVR", label: "SVR", slot_type: "supervisor", branch_code: "Andijon", is_active: true, sort_order: 0, supervisor_user_id: null, supervisee_agent_slot_ids: [10, 11], warehouse_id: null }
    ];
    const range = { from: new Date("2026-12-01T00:00:00Z"), to: new Date("2027-01-01T00:00:00Z") };
    const teams = buildResTeams({
      bundle: { users, slots, plans: [], payrollItems: [], roleConfigs: [], empConfigs: [], gridSnaps: [], payrollRecords: [], clientAssigns: [], okbRows: [] },
      year: 2026,
      month: 12,
      range,
      includeVacant: true,
      userById: new Map(users.map((u) => [u.id, u])),
      slotById: new Map(slots.map((s) => [s.id, s])),
      holderBySlot: new Map([[10, 1], [11, 3], [20, 2]]),
      slotByUser: new Map([[1, 10], [3, 11], [2, 20]]),
      slotStartedAt: new Map([
        [1, new Date("2026-12-03T00:00:00Z")],
        [3, new Date("2026-08-15T00:00:00Z")],
        [2, new Date("2026-08-15T00:00:00Z")]
      ]),
      groupNameById: new Map(),
      groupsForAgent: () => [],
      whToBranch: new Map(),
      regionLookup: new Map(),
      canonBranch: (...r: Array<string | null | undefined>) => r.find((x) => x)?.trim() || "Без филиала",
      codeOfUser: (u, sc) => sc || u?.code || "",
      attendanceMap: new Map(),
      relevantUsers: users
    } as never);

    expect(teams).toHaveLength(1);
    expect(teams[0]!.agents.map((a) => a.code)).toEqual(["PMNEW"]);
    expect(teams[0]!.supervisor.userId).toBeNull();
  });

  it("formats HTML caption safely and sends document via multipart sendDocument", async () => {
    const { formatResTelegramCaption, sendResReportToTelegram } = await import(
      "../src/modules/payroll/res-report/res-report.telegram"
    );
    const cap = formatResTelegramCaption(sampleSummary, "A&B <Corp>");
    expect(cap).toContain("A&amp;B &lt;Corp&gt;");
    expect(cap).toContain("80.0%");
    expect(cap.length).toBeLessThanOrEqual(1000);

    mockedSettings.getResTelegramSettingsRaw.mockResolvedValue({
      stored: { ...DEFAULT_RES_TELEGRAM_SETTINGS, enabled: true, chatId: "-100999", messageThreadId: 77 },
      timezone: "Asia/Tashkent"
    });
    mockedXlsx.generateResReportForTenant.mockResolvedValue({
      buffer: Buffer.from("PK\x03\x04fake"),
      filename: "РЕС_2026_11_ЗП_2026-11-20.xlsx",
      data: { tenantName: "RES Demo" },
      summary: sampleSummary
    });
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ ok: true, result: { message_id: 555 } })
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await sendResReportToTelegram(1, { trigger: "cron", dateYmd: "2026-11-20" });
    expect(res.ok).toBe(true);
    expect(res.messageId).toBe(555);
    expect(res.chatId).toBe("-100999");
    expect(res.messageThreadId).toBe(77);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(String(url)).toContain("/sendDocument");
    const fd = init.body as FormData;
    expect(fd.get("chat_id")).toBe("-100999");
    expect(fd.get("message_thread_id")).toBe("77");
    expect(mockedSettings.recordResSendOutcome).toHaveBeenCalledWith(1, expect.objectContaining({ messageId: 555, error: null }));
    expect(fd.get("reply_markup")).toBeNull();
  });

  it("attaches Telegram web and Excel buttons when a public HTTPS panel URL is configured", async () => {
    const { sendResReportToTelegram } = await import("../src/modules/payroll/res-report/res-report.telegram");
    mockedSettings.getResTelegramSettingsRaw.mockResolvedValue({
      stored: {
        ...DEFAULT_RES_TELEGRAM_SETTINGS,
        enabled: true,
        chatId: "-100999",
        includeWebLink: true,
        publicWebUrl: "https://salesarena.sale"
      },
      timezone: "Asia/Tashkent"
    });
    mockedSettings.resolveResPublicOrigins.mockReturnValue({
      appOrigin: "https://salesarena.sale",
      apiOrigin: "https://api.salesarena.sale"
    });
    mockedXlsx.generateResReportForTenant.mockResolvedValue({
      buffer: Buffer.from("PK\x03\x04fake"),
      filename: "РЕС_2026_11_ЗП_2026-11-20.xlsx",
      data: { tenantName: "RES Demo" },
      summary: sampleSummary
    });
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ ok: true, result: { message_id: 556 } })
    });
    vi.stubGlobal("fetch", fetchMock);

    await sendResReportToTelegram(1, { trigger: "manual", dateYmd: "2026-11-20" });
    const fd = fetchMock.mock.calls[0]![1].body as FormData;
    expect(String(fd.get("caption"))).toContain("Webda ochish");
    expect(String(fd.get("caption"))).toContain("https://salesarena.sale/res-report/");
    const markup = JSON.parse(String(fd.get("reply_markup"))) as {
      inline_keyboard: Array<Array<{ text: string; url: string }>>;
    };
    expect(markup.inline_keyboard[0]?.[0]?.text).toBe("📊 Webda ochish");
    expect(markup.inline_keyboard[0]?.[0]?.url).toMatch(/^https:\/\/salesarena\.sale\/res-report\//);
    expect(markup.inline_keyboard[0]?.[1]?.text).toBe("📥 Excel yuklab olish");
    expect(markup.inline_keyboard[0]?.[1]?.url).toMatch(/^https:\/\/api\.salesarena\.sale\/api\/public\/res-report\/.+\/download$/);
  });

  it("preserves message_thread_id when manual send passes the same saved chat_id, and runs cron idempotently", async () => {
    const { sendResReportToTelegram } = await import("../src/modules/payroll/res-report/res-report.telegram");
    const { runResReportCronTick } = await import("../src/lib/res-report-cron");

    mockedSettings.getResTelegramSettingsRaw.mockResolvedValue({
      stored: { ...DEFAULT_RES_TELEGRAM_SETTINGS, enabled: true, chatId: "-100999", messageThreadId: 42 },
      timezone: "Asia/Tashkent"
    });
    mockedXlsx.generateResReportForTenant.mockResolvedValue({
      buffer: Buffer.from("PK\x03\x04fake"),
      filename: "РЕС_2026_12_ЗП_2026-12-16.xlsx",
      data: { tenantName: "RES Demo" },
      summary: sampleSummary
    });
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ ok: true, result: { message_id: 777 } })
    });
    vi.stubGlobal("fetch", fetchMock);

    const sameChat = await sendResReportToTelegram(1, { trigger: "manual", chatIdOverride: "-100999" });
    expect(sameChat.messageThreadId).toBe(42);
    expect((fetchMock.mock.calls[0]![1].body as FormData).get("message_thread_id")).toBe("42");

    const diffChat = await sendResReportToTelegram(1, { trigger: "manual", chatIdOverride: "-100888" });
    expect(diffChat.messageThreadId).toBeNull();
    expect((fetchMock.mock.calls[1]![1].body as FormData).get("message_thread_id")).toBeNull();

    fetchMock.mockClear();
    // Tenant 1 due, tenant 2 already sent today -> only tenant 1 sends
    mockedSettings.listTenantsForResCron.mockResolvedValue([
      { tenantId: 1, timezone: "Asia/Tashkent", stored: { ...DEFAULT_RES_TELEGRAM_SETTINGS, enabled: true, chatId: "-100999", sendHour: 8, sendMinute: 30, lastSentDate: null } },
      { tenantId: 2, timezone: "Asia/Tashkent", stored: { ...DEFAULT_RES_TELEGRAM_SETTINGS, enabled: true, chatId: "-100777", sendHour: 8, sendMinute: 30, lastSentDate: "2026-12-17" } }
    ]);
    const tick = await runResReportCronTick(new Date("2026-12-17T04:00:00Z")); // 09:00 Tashkent
    expect(tick).toEqual({ checked: 2, sent: 1, failed: 0 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("throws CHAT_ID_MISSING when group chat id is not set", async () => {
    const { sendResTestMessage } = await import("../src/modules/payroll/res-report/res-report.telegram");
    mockedSettings.getResTelegramSettingsRaw.mockResolvedValue({
      stored: { ...DEFAULT_RES_TELEGRAM_SETTINGS, chatId: "" },
      timezone: "Asia/Tashkent"
    });
    await expect(sendResTestMessage(1)).rejects.toThrow("CHAT_ID_MISSING");
  });
});
