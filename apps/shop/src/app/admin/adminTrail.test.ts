import { describe, expect, it, vi } from "vitest";
import { buildAdminTrail } from "./adminTrail";

function baseCtx(overrides: Partial<Parameters<typeof buildAdminTrail>[0]> = {}) {
  return {
    activeTab: "overview",
    pageTitle: "Home",
    selectedOrder: false,
    isSettingsPage: false,
    onStockroomPage: false,
    goToOverview: vi.fn(),
    clearSelectedOrder: vi.fn(),
    openSettingsHome: vi.fn(),
    openStockroomHome: vi.fn(),
    openStockroomPage: vi.fn(),
    openWebsitePage: vi.fn(),
    ...overrides,
  };
}

describe("buildAdminTrail", () => {
  it("keeps top-level pages at 2 crumbs", () => {
    const trail = buildAdminTrail(baseCtx());
    expect(trail.map((c) => c.label)).toEqual(["Admin", "Home"]);
  });

  it("shows Admin › Settings › <subpage> for Settings pages", () => {
    const ctx = baseCtx({ activeTab: "settings", isSettingsPage: true, settingsChildLabel: "Payments", pageTitle: "Payments" });
    const trail = buildAdminTrail(ctx);
    expect(trail.map((c) => c.label)).toEqual(["Admin", "Settings", "Payments"]);
    trail[1].onClick?.();
    expect(ctx.openSettingsHome).toHaveBeenCalledTimes(1);
  });

  it("shows Admin › Stockroom › <group> › <page> for nested Stockroom pages", () => {
    const ctx = baseCtx({
      activeTab: "stockroom",
      onStockroomPage: true,
      stockroomGroupLabel: "Bookkeeping",
      stockroomGroupFirstPage: "books",
      pageTitle: "Expenses",
    });
    const trail = buildAdminTrail(ctx);
    expect(trail.map((c) => c.label)).toEqual(["Admin", "Stockroom", "Bookkeeping", "Expenses"]);
    trail[2].onClick?.();
    expect(ctx.openStockroomPage).toHaveBeenCalledWith("books");
  });

  it("shows Admin › <group> › <page> for grouped Website pages", () => {
    const ctx = baseCtx({
      activeTab: "collections",
      websiteGroupLabel: "Books",
      websiteGroupFirstPage: "catalog",
      pageTitle: "Collections",
    });
    const trail = buildAdminTrail(ctx);
    expect(trail.map((c) => c.label)).toEqual(["Admin", "Books", "Collections"]);
    trail[1].onClick?.();
    expect(ctx.openWebsitePage).toHaveBeenCalledWith("catalog");
  });
});
