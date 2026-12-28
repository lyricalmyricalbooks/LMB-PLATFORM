// @vitest-environment jsdom
// Settings › Apps: the store's cards, an app's own page (steps, paste, disconnect behind a question), the Connected list
// with problems first, other makers' apps, and activity with the shop's reason for a refusal.
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const settings = vi.hoisted(() => ({ tawk: "", clarity: "", ads: {} as Record<string, string>, saved: [] as any[] }));
vi.mock("../../lib/firebase", () => ({ auth: { currentUser: null }, db: {} }));
vi.mock("./clarityAdmin", async (real) => ({ ...(await real<any>()), clarityApi: { load: async () => settings.clarity, save: async (id: string) => { settings.saved.push(["clarity", id]); settings.clarity = id; } } }));
vi.mock("./tawkAdmin", () => ({ tawkApi: { load: async () => settings.tawk, save: async (chat: string) => { settings.saved.push(["tawk", chat]); settings.tawk = chat; } } }));
vi.mock("./AdPixelsCard", () => ({ adPixelsApi: { load: async () => settings.ads, save: async (company: string, id: string) => { settings.saved.push(["ads", company, id]); settings.ads = { ...settings.ads, [company]: id }; } } }));
vi.mock("./googleConnect", async (real) => ({ ...(await real<any>()), useGoogleConnect: () => ({ mode: "ready", status: { enabled: true, connected: false } }) }));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const { AppsSettings } = await import("./AppsSettings");
const { addAddress } = await import("./appActivity");
const { adminApi } = await import("./api");

const PAL = { appId: "app_0000000000a1", name: "Parcel Pal", tagline: "Cheaper labels", description: "", category: "orders-shipping", categoryName: "Orders and shipping", supportEmail: "help@pal.example", website: "https://pal.example", installAddress: "https://pal.example/start", permissions: [{ scope: "write_orders", words: "Add tracking and mark orders as sent", personal: true }] };
const MAIL = { ...PAL, appId: "app_0000000000b2", own: "mailchimp", name: "Mailchimp", category: "marketing", categoryName: "Marketing and email" };

const PK = `pk_${"a1".repeat(17)}`;
const BAD = `pk_${"b2".repeat(17)}`;
let root: Root | null = null;
beforeEach(() => { settings.tawk = ""; settings.clarity = ""; settings.ads = {}; settings.saved = []; });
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
    expect([...document.querySelectorAll(".ap-card")].map((c) => c.getAttribute("data-app"))).toEqual(["facebook", "pinterest", "tiktok", "googleads", "snapchat", "reddit", "microsoftads"]);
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

  it("connects a chat from its direct link", async () => {
    await show(apiWith().api, { open: "tawk" });
    await type("https://dashboard.tawk.to/");
    await click(byText(".ap-form button", "Connect"));
    expect(document.querySelector(".ap-form")!.textContent).toContain("isn't a direct chat link");
    await type("https://tawk.to/chat/5f1a2b3c4d5e6f7a8b9c0d1e/1hq2abcde");
    await click(byText(".ap-form button", "Connect"));
    expect(settings.saved).toEqual([["tawk", "5f1a2b3c4d5e6f7a8b9c0d1e/1hq2abcde"]]);
  });

  it("connects a pasted app, asks which list, and disconnects only after asking", async () => {
    let klaviyo: any = { state: "off" };
    const calls: any[] = [];
    const { api } = apiWith({
      connections: async () => ({ klaviyo }),
      connect: async (app: string, values: any) => { calls.push(["connect", app, values]); if (values.key === BAD) throw new Error("Klaviyo didn't accept that code."); return (klaviyo = { state: "choose", counts: "readers", choices: [{ id: "l1", name: "Newsletter" }] }); },
      choose: async (app: string, id: string) => { calls.push(["choose", app, id]); klaviyo = { state: "working", counts: "readers", count: 0, choice: { id: "l1", name: "Newsletter" } }; return klaviyo; },
      disconnect: async (app: string) => { calls.push(["disconnect", app]); klaviyo = { state: "off" }; },
    });
    await show(api, { open: "klaviyo" });
    await type("Ab12Cd");
    await click(byText(".ap-form button", "Connect"));
    expect(document.querySelector(".ap-form")!.textContent, "the wrong code is named here, and never sent").toContain("short public code");
    expect(calls).toEqual([]);
    await type(BAD);
    await click(byText(".ap-form button", "Connect"));
    expect(document.querySelector(".ap-form")!.textContent).toContain("didn't accept that code");
    await type(`Code: ${PK}`);
    await click(byText(".ap-form button", "Connect"));
    expect(page()).toContain("One more step");
    const select = document.querySelector<HTMLSelectElement>(".ap-form select")!;
    expect(select.value, "the list plainly meant is picked already").toBe("l1");
    await act(async () => { select.value = "l1"; select.dispatchEvent(new Event("change", { bubbles: true })); });
    await click(byText(".ap-form button", "Use this one"));
    expect(page()).toContain("It's working");
    await click(byText("button", "Disconnect"));
    expect(calls).toHaveLength(3);
    await click(byText(".rp-dialog button", "Disconnect"));
    expect(calls).toEqual([["connect", "klaviyo", { key: BAD }], ["connect", "klaviyo", { key: PK }], ["choose", "klaviyo", "l1"], ["disconnect", "klaviyo"]]);
    expect(document.querySelector(".ap-form input")).toBeTruthy();
  });

  it("checks a paste at once, and reads what's copied on a press without showing or sending the wrong thing", async () => {
    let klaviyo: any = { state: "off" };
    const sent: any[] = [];
    let copied = "my bank password";
    vi.stubGlobal("navigator", Object.assign(Object.create(navigator), { clipboard: { readText: async () => copied } }));
    const { api } = apiWith({ connections: async () => ({ klaviyo }), connect: async (_app: string, values: any) => { sent.push(values); return (klaviyo = { state: "working", counts: "readers", count: 0 }); } });
    await show(api, { open: "klaviyo" });
    expect(document.querySelector<HTMLAnchorElement>(".ap-steps a")!.href).toContain("create-private-api-key?scopes=");
    await click(byText(".ap-form button", "Paste and connect"));
    expect(document.querySelector(".ap-form")!.textContent).toContain("isn't a Klaviyo private code");
    expect(document.querySelector<HTMLInputElement>(".ap-form input")!.value).toBe("");
    expect(sent).toEqual([]);
    copied = PK;
    await click(byText(".ap-form button", "Paste and connect"));
    expect(sent).toEqual([{ key: PK }]);
    expect(page()).toContain("It's working");
    await click(byText("button", "Change details"));
    const paste = Object.assign(new Event("paste", { bubbles: true, cancelable: true }), { clipboardData: { getData: () => ` ${BAD} ` } });
    await act(async () => { document.querySelector(".ap-form input")!.dispatchEvent(paste); });
    await flush();
    expect(sent.at(-1)).toEqual({ key: BAD });
    vi.unstubAllGlobals();
  });

  it("offers the company's own sign-in, finishes it on the way back, and keeps pasting as the other way", async () => {
    const ticket = "a".repeat(48);
    let discord: any = { state: "off", signIn: true };
    const calls: any[] = [];
    const { api } = apiWith({
      connections: async () => ({ discord }), signIn: async (...a: any[]) => { calls.push(a); return "https://discord.com/oauth2/authorize?x"; },
      finish: async (...a: any[]) => { calls.push(a); return (discord = { state: "working", signIn: true, counts: "orders", count: 0 }); },
    });
    await show(api, { open: "discord", openSignIn: (url: string) => calls.push(url) });
    await click(byText("button", "Continue with Discord"));
    expect(calls).toEqual([["discord", `${location.origin}/#settings/apps/discord`], "https://discord.com/oauth2/authorize?x"]);
    await click(byText("button", "Paste a code instead"));
    expect(document.querySelector(".ap-form input")).toBeTruthy();
    act(() => root!.unmount());
    history.replaceState(null, "", "/?keep=1&appSignIn=denied");
    await show(api, { open: "discord" });
    expect(document.querySelector("[role=alert]")!.textContent).toContain("Discord was told no");
    act(() => root!.unmount());
    history.replaceState(null, "", `/?keep=1&appSignIn=ok&appTicket=${ticket}`);
    await show(api, { open: "discord" });
    await flush();
    expect(calls.at(-1)).toEqual(["discord", ticket]);
    expect(location.search, "the ticket never stays on the address").toBe("?keep=1");
    expect(page()).toContain("It's working");
    history.replaceState(null, "", "/");
  });

  it("says what's wrong on the page of an app that has already sent something", async () => {
    await show(apiWith({ connections: async () => ({ discord: { state: "fix", counts: "orders", count: 9, problem: "The address isn't there any more." } }) }).api, { open: "discord" });
    expect(document.querySelector("[aria-label=\"How it's doing\"]")!.textContent).toContain("The address isn't there any more.");
  });

  it("names an order that didn't go, and shows the signing phrase only when asked", async () => {
    const { api } = apiWith({ connections: async () => ({ anyapp: { state: "working", counts: "orders", count: 4, note: "Order 1042 didn't go." } }), phrase: async () => "phrase-1", test: async () => {} });
    await show(api, { open: "anyapp" });
    expect(page()).toContain("Order 1042 didn't go.");
    expect(document.querySelector("input")).toBeNull();
    await click(byText("button", "Show signing phrase"));
    expect(document.querySelector("input")!.value).toBe("phrase-1");
    await click(byText("button", "Send a test"));
    expect(page()).toContain("Sent. Look for it");
  });

  it("keeps the other ad IDs when one changes", async () => {
    settings.ads = { meta: "", pinterest: "2612345678901", tiktok: "" };
    await show(apiWith().api, { open: "facebook" });
    await type("123456789012345");
    await click(byText(".ap-form button", "Connect"));
    expect(settings.saved).toEqual([["ads", "meta", "123456789012345"]]);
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

  it("connects Shippo with a pasted code, says so when it's only a practice one, and shows nothing as opening soon", async () => {
    const calls: any[] = [];
    let now: any = { connected: false, available: false };
    const link = vi.spyOn(adminApi, "shippoLink").mockImplementation(async (step: any, args: any) => {
      if (step !== "status") calls.push([step, args]);
      if (step === "paste") now = { connected: true, practice: args.token.includes("_test_") };
      return now;
    });
    await show(apiWith().api);
    expect(document.querySelector(".ap-soon")).toBeNull();
    await click(card("shippo"));
    const code = ["shippo", "test", "a1".repeat(12)].join("_");
    await type(code);
    await click(byText(".ap-form button", "Connect"));
    expect(calls).toEqual([["paste", { token: code }]]);
    expect(page()).toContain("no real postage");
    await click(byText("button", "Prices at checkout"));
    expect(window.location.hash).toBe("#settings/shipping/carrier");
    link.mockRestore();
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
