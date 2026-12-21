import { expect, test } from "@playwright/test";
import { installFakeAdminSession } from "./fake-session";

test.describe("Dashboard shell (FAZA 10)", () => {
  test("middleware: sd_auth + sessiya — /dashboard qobig‘i", async ({ page, context }) => {
    await installFakeAdminSession(context);

    await page.goto("/dashboard");

    await expect(page.locator("html")).toHaveAttribute("lang", "ru");
    await expect(page.locator("main#salec-main")).toBeAttached();
    await expect(
      page.getByRole("link", { name: "Перейти к основному содержимому" })
    ).toHaveAttribute("href", "#salec-main");

    await expect(
      page.getByRole("heading", { level: 1, name: /^Дашборд/ })
    ).toBeVisible({ timeout: 20_000 });

    const statsError = page.getByText("Не удалось загрузить дашборд супервайзера.");
    const statsOk = page.getByRole("heading", { name: "KPI план продаж (месяц)" });
    await Promise.race([
      statsError.waitFor({ state: "visible", timeout: 30_000 }),
      statsOk.waitFor({ state: "visible", timeout: 30_000 })
    ]);
  });
});
