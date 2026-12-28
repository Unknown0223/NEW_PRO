import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(__dirname, "..");
const src = (rel: string) => readFileSync(join(root, rel), "utf8");

describe("dashboard UI language is Russian", () => {
  it("keeps staff nav labels in Russian", () => {
    const nav = src("components/dashboard/nav-config.ts");
    expect(nav).toMatch(/Партнёры экспедиторов/);
    expect(nav).toMatch(/AI Помощник/);
    expect(nav).not.toMatch(/Ulashish partnyorlari/);
    expect(nav).not.toMatch(/AI Yordamchi/);
  });

  it("shows expeditor partners and daily reports in Russian", () => {
    const partners = src("app/(dashboard)/settings/expeditor-partners/page.tsx");
    expect(partners).toMatch(/Партнёры экспедиторов/);
    expect(partners).not.toMatch(/Ulashish partnyorlari/);
    expect(partners).not.toMatch(/Tanlang/);

    const daily = src("components/settings/daily-reports-settings.tsx");
    expect(daily).toMatch(/Ежедневные отчёты/);
    expect(daily).not.toMatch(/Kunlik hisobotlar/);
    expect(daily).not.toMatch(/Saqlash/);
  });

  it("shows the assistant shell in Russian", () => {
    const workspace = src("components/assistant/assistant-workspace.tsx");
    expect(workspace).toMatch(/AI Помощник/);
    expect(workspace).not.toMatch(/AI Yordamchi/);
    const prompts = src("components/assistant/prompts.ts");
    expect(prompts).toMatch(/Сколько продаж сегодня/);
    expect(prompts).not.toMatch(/Bugun savdo/);
  });

  it("shows proposed-plan chrome in Russian", () => {
    const shell = src("components/plans/taklifiy-reja/taklifiy-reja-shell.tsx");
    expect(shell).toMatch(/Филиал/);
    expect(shell).not.toMatch(/Filial → supervayzer/);
    expect(shell).toMatch(/Онлайн/);
    expect(shell).not.toMatch(/LIVE/);
    expect(shell).not.toMatch(/draft-цели/);
    const bar = src("components/plans/taklifiy-reja/components/context-bar.tsx");
    expect(bar).toMatch(/ЦЕЛЕВОЙ МЕСЯЦ/);
    expect(bar).not.toMatch(/MAQSAD OYI/);
    expect(bar).toMatch(/periodLabelRu\(context\.source\)/);
    expect(bar).toMatch(/periodLabelRu\(context\.target\)/);
    expect(bar).not.toMatch(/>\s*\{periodKey\(context\.source\)\}/);
    const drafts = src("components/plans/taklifiy-reja/components/drafts-panel.tsx");
    expect(drafts).toMatch(/Импорт JSON/);
    expect(drafts).not.toMatch(/JSON import/);
    expect(drafts).not.toMatch(/approved\/pending/);
    const cell = src("components/plans/taklifiy-reja/components/cell-editor.tsx");
    expect(cell).toMatch(/aria-label="Сбросить"/);
    expect(cell).not.toMatch(/aria-label="Reset"/);
  });
});
