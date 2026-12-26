import { describe, expect, it } from "vitest";
import { dashboardSidebarLayout } from "@/components/dashboard/nav-config";
import { isNavItemAllowed } from "@/lib/nav-route-access";

function activityNav() {
  for (const entry of dashboardSidebarLayout) {
    if (entry.kind === "link" && entry.item.href === "/activity") return entry.item;
  }
  throw new Error("activity nav yo‘q");
}

describe("activity nav", () => {
  it("opens only for admin, even if activity.history.view is granted", () => {
    const nav = activityNav();
    expect(isNavItemAllowed(nav, "admin", new Set())).toBe(true);
    expect(isNavItemAllowed(nav, "operator", new Set(["activity.history.view"]))).toBe(false);
    expect(isNavItemAllowed(nav, "operator", new Set())).toBe(false);
  });
});
