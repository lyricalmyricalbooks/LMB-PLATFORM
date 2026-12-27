// @vitest-environment jsdom
// Before a shop opens, the website picked on Online store is its website at once, with the real draft code underneath.
import { act, createElement as h } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
vi.mock("./WebsitePage", () => ({ WebsitePage: () => null, sampleShopState: (id: string) => ({ id }) }));
vi.mock("./WebsiteFrame", () => ({ WebsiteFrame: () => null }));
vi.mock("./RedirectsCard", () => ({ RedirectsCard: () => null }));

it("a picked website goes straight in with nothing left waiting", { timeout: 20000 }, async () => {
  const { adminApi } = await import("./api");
  const { setThemeBackend } = await import("./themeStore");
  (await import("./auditLog")).auditLog.record = async () => {};
  const { featuresData } = await import("./featuresApi");
  const { shopInTheme } = await import("./shopInTheme");
  const { starterTheme } = await import("./websiteChoice");
  const { DesignHome } = await import("./DesignHome");
  let live: any = { ...shopInTheme(starterTheme("starter-gallery", null), { kind: "products" }, { design: {}, info: { name: "Moth Press" } }, "other", []).design, showUnderConstruction: true };
  let draft = live, savedThemes: any[] = [], rev = 1;
  setThemeBackend({
    open: async () => ({ draft, rev, savedThemes }), saveThemes: async (_: any, next: any[]) => { savedThemes = next; }, fieldUpdate: async () => {}, readField: async () => undefined,
    write: async (_: number, next: any, published?: any) => { draft = next; if (published) live = published; return ++rev; },
  } as any);
  featuresData.watch = (tell) => { tell({ on: ["trywebsites"] }); return () => {}; };
  Object.assign(adminApi, { getSettings: async () => ({ design: live }), getPages: async () => [], getAllBooks: async () => [], getFirstWeek: async () => ({ sells: "other" }), createPage: async () => {}, recordAuditLog: async () => {} });
  const host = document.createElement("div");
  document.body.append(host);
  const wait = async (ok: () => unknown) => { for (let i = 0; i < 200 && !ok(); i++) await act(async () => { await new Promise((r) => setTimeout(r, 20)); }); };
  const root = createRoot(host);
  await act(async () => { root.render(h(DesignHome, { settings: { info: { name: "Moth Press" }, design: live }, onOpenStudio: vi.fn(), onViewSite: vi.fn() })); });
  const button = (name: string) => [...host.querySelectorAll("button")].find((b) => (b.getAttribute("aria-label") || b.textContent || "").startsWith(name));
  await wait(() => button("Try Larder"));
  await act(async () => button("Try Larder")!.click());
  await act(async () => button("Use this website")!.click());
  await wait(() => live.themeBase.id === "starter-larder" && !host.querySelector(".rp-try"));
  expect(live.themeBase.id).toBe("starter-larder");
  expect(live.showUnderConstruction).toBe(true);
  expect(host.querySelector("[data-testid=your-website] h2")!.textContent).toContain("Larder");
  expect(host.querySelector("[data-testid=your-draft]")).toBeNull();
  await act(async () => root.unmount());
});
