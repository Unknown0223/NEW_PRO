import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { installFakeAdminSession } from "./fake-session";

async function assertNoCriticalAxe(page: import("@playwright/test").Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa"])
    .disableRules(["color-contrast"])
    .analyze();

  const critical = results.violations.filter((v) => v.impact === "critical" || v.impact === "serious");
  expect(critical, JSON.stringify(critical, null, 2)).toEqual([]);
}

test.describe("A11y smoke", () => {
  test.beforeEach(async ({ context }) => {
    await installFakeAdminSession(context);
  });

  test("dashboard has no critical axe violations", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { name: "Панель управления" })).toBeVisible({
      timeout: 20_000
    });
    await assertNoCriticalAxe(page);
  });

  test("orders shell has no critical axe violations", async ({ page }) => {
    await page.goto("/orders");
    await expect(page).not.toHaveURL(/\/login/);
    const heading = page.getByRole("heading", { name: "Заявки" });
    const loading = page.getByText("Загрузка…");
    await Promise.race([
      heading.waitFor({ state: "visible", timeout: 30_000 }),
      loading.waitFor({ state: "visible", timeout: 30_000 })
    ]);
    await assertNoCriticalAxe(page);
  });

  test("payments shell has no critical axe violations", async ({ page }) => {
    await page.goto("/payments");
    await expect(page).not.toHaveURL(/\/login/);
    const h1 = page.locator("h1").first();
    await h1.waitFor({ state: "visible", timeout: 30_000 });
    await expect(h1).toContainText(/Оплаты|To.?ловлар/i);
    await assertNoCriticalAxe(page);
  });
});
