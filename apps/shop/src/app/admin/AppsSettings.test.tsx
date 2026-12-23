// @vitest-environment jsdom
// Settings › Apps: the store's cards, an app's own page (steps, paste, disconnect behind a question), the Connected list
// with problems first, other makers' apps, and activity with the shop's reason for a refusal.
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const settings = vi.hoisted(() => ({ clarity: "", ads: { meta: "", pinterest: "", tiktok: "" }, saved: [] as any[] }));
vi.mock("../../lib/firebase", () => ({ auth: { currentUser: null }, db: {} }));
vi.mock("./clarityAdmin", async (real) => ({ ...(await real<any>()), clarityApi: { load: async () => settings.clarity, save: async (id: string) => { settings.saved.push(["clarity", id]); settings.clarity = id; } } }));
vi.mock("./AdPixelsCard", () => ({ adPixelsApi: { load: async () => settings.ads, save: async (ids: any) => { settings.saved.push(["ads", ids]); settings.ads = ids; } } }));
vi.mock("./googleConnect", async (real) => ({ ...(await real<any>()), useGoogleConnect: () => ({ mode: "ready", status: { enabled: true, connected: false } }) }));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const { AppsSettings } = await import("./AppsSettings");
const { addAddress } = await import("./appActivity");

const PAL = { appId: "app_0000000000a1", name: "Parcel Pal", tagline: "Cheaper labels", description: "", category: "orders-shipping", categoryName: "Orders and shipping", supportEmail: "help@pal.example", website: "https://pal.example", installAddress: "https://pal.example/start", permissions: [{ scope: "write_orders", words: "Add tracking and mark orders as sent", personal: true }] };
const MAIL = { ...PAL, appId: "app_0000000000b2", own: "mailchimp", name: "Mailchimp", category: "marketing", categoryName: "Marketing and email" };

let root: Root | null = null;
beforeEach(() => { settings.clarity = ""; settings.ads = { meta: "", pinterest: "", tiktok: "" }; settings.saved = []; });
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ""; });
const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const click = async (el: Element | null | undefined) => { expect(el).toBeTruthy(); await act(async () => { (el as HTMLElement).click(); }); await flush(); };
const byText = (sel: string, text: string) => [...document.querySelectorAll(sel)].find((e) => e.textContent?.trim() === text);
const card = (id: string) => document.querySelector(`.ap-card[data-app="${id}"]`);
const page = () => document.body.textContent ?? "";
const type = (value: string) => act(async () => {
  const input = document.querySelector<HTMLInputElement>(".ap-form input")!;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
});

function apiWith(over: Record<string, any> = {}) {
  let installed: any[] = [PAL];
  const calls: string[] = [];
  return {
    calls,
    api: {
      installed: async () => installed, store: async () => ({ apps: [PAL, MAIL], categories: [] }),
      connections: async () => ({ mailchimp: { state: "off" } }),
      remove: async (id: string) => { calls.push(id); installed = installed.filter((a) => a.appId !== id); },
      activity: async () => [{ id: "r1", app: "Parcel Pal", what: "Marked order 1 sent", when: "2026-11-04T15:00:00Z", state: "refused", reason: "Order on hold: author" }],
      ...over,
    } as any,
  };
}
async function show(api: any, extra: Record<string, any> = {}) {
  root = createRoot(document.body.appendChild(document.createElement("div")));
  await act(async () => { root!.render(h(AppsSettings, { api, shopId: "moth-press", ...extra })); });
  await flush();
}
const quickbooks = (status: Record<string, any>) => ({ status: async () => status as any, panel: h("p", { id: "qb-steps" }, "QuickBooks steps") });

describe("Settings › Apps", () => {
  it("shows the store as cards, narrows by kind and by search, and suggests one app", async () => {
    await show(apiWith().api);
    expect(card("mailchimp")).toBeTruthy();
    expect(card("mailchimp")!.querySelector("[data-brand=mailchimp]"), "our own app shows the company's logo").not.toBeNull();
    expect(card(PAL.appId)!.textContent).toContain("Connected");
    expect(page()).toContain("A good next app for you");
    await click(byText(".ap-filter", "Ads"));
    expect([...document.querySelectorAll(".ap-card")].map((c) => c.getAttribute("data-app"))).toEqual(["facebook", "pinterest", "tiktok"]);
    expect(page()).not.toContain("A good next app for you");
  });

  it("connects an app whose ID is pasted, refusing one that isn't an ID, and disconnects only after asking", async () => {
    const opened: string[] = [];
    await show(apiWith().api, { onOpen: (id: string) => opened.push(id) });
    await click(card("clarity"));
    expect(opened).toEqual(["clarity"]);
    await type("no!");
    await click(byText(".ap-form button", "Connect"));
    expect(document.querySelector(".ap-form")!.textContent).toContain("isn't a Clarity project ID");
    expect(settings.saved).toEqual([]);
    await type("abc12def34");
    await click(byText(".ap-form button", "Connect"));
    expect(settings.saved).toEqual([["clarity", "abc12def34"]]);
    expect(page()).toContain("It's working");
    await click(byText("button", "Disconnect"));
    expect(settings.saved).toHaveLength(1);
    await click(byText(".rp-dialog button", "Disconnect"));
    expect(settings.saved.at(-1)).toEqual(["clarity", ""]);
  });

  it("keeps the other ad IDs when one changes", async () => {
    settings.ads = { meta: "", pinterest: "2612345678901", tiktok: "" };
    await show(apiWith().api, { open: "facebook" });
    await type("123456789012345");
    await click(byText(".ap-form button", "Connect"));
    expect(settings.saved).toEqual([["ads", { meta: "123456789012345", pinterest: "2612345678901", tiktok: "" }]]);
  });

  it("lists what's connected with problems first, and says so in the store", async () => {
    settings.clarity = "abc12def34";
    const { api } = apiWith({ installed: async () => [PAL, MAIL], connections: async () => ({ mailchimp: { state: "fix", problem: "Mailchimp didn't accept the sign-in. Connect it again." } }) });
    await show(api, { open: "connected" });
    expect([...document.querySelectorAll(".ap-list li")].map((r) => r.getAttribute("data-app"))).toEqual(["mailchimp", "clarity", PAL.appId]);
    expect(document.querySelector(".ap-list li")!.textContent).toContain("Connect it again");
    await click(byText("[role=tab]", "App store"));
    expect(page()).toContain("One app needs you");
    await click(byText(".ap-side button", "Fix it"));
    expect(document.querySelector('[data-app-page="mailchimp"]')).toBeTruthy();
  });

  it("opens another maker's app with what it can do, and removes it only after asking", async () => {
    const { api, calls } = apiWith();
    await show(api);
    await click(card(PAL.appId));
    expect(page()).toContain("Personal details");
    await click(byText("button", "Remove"));
    expect(calls).toEqual([]);
    await click(byText(".rp-dialog button", "Disconnect"));
    expect(calls).toEqual([PAL.appId]);
  });

  it("still shows the built-in apps when the platform can't be reached, and says some weren't checked", async () => {
    const down = async () => { throw new Error("down"); };
    await show(apiWith({ installed: down }).api);
    expect(card("clarity")).toBeTruthy();
    expect(document.querySelector("[role=alert]")!.textContent).toContain("couldn't check some of your apps");
  });

  it("says nothing is wrong in a shop without the platform's store", async () => {
    await show(apiWith({ installed: async () => { throw Object.assign(new Error("off"), { code: "not_available" }); } }).api);
    expect(card("clarity")).toBeTruthy();
    expect(document.querySelector("[role=alert]")).toBeNull();
  });

  it("shows activity with the reason", async () => {
    await show(apiWith().api, { open: "activity" });
    expect(page()).toContain("Order on hold: author");
  });

  it("opens QuickBooks' own steps, and keeps it under Opening soon while the link is off", async () => {
    await show(apiWith().api, { quickbooks: quickbooks({ enabled: true, connected: false }) });
    await click(card("quickbooks"));
    expect(document.getElementById("qb-steps")).toBeTruthy();
    act(() => root?.unmount());
    document.body.innerHTML = "";
    await show(apiWith().api, { quickbooks: quickbooks({ enabled: false }) });
    expect(card("quickbooks")).toBeNull();
    expect(document.querySelector(".ap-soon")!.textContent).toContain("QuickBooks");
  });

  it("opens Google in its own settings", async () => {
    const tabs: string[] = [];
    await show(apiWith().api, { open: "google", onOpenSettingsTab: (t: string) => tabs.push(t) });
    await click(byText("button", "Continue with Google"));
    expect(tabs).toEqual(["google"]);
  });

  it("sends Add to the app's start address with the shop", () => {
    expect(addAddress(PAL as any, "moth-press")).toBe("https://pal.example/start?shop=moth-press");
    expect(addAddress({ ...MAIL, installAddress: "" } as any, "moth-press")).toBe("https://pal.example");
  });
});
