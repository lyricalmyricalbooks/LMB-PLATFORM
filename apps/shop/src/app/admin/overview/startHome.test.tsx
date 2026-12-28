// @vitest-environment jsdom
// A new shop's first days the new way (control-room/features.js "Starting a shop"), from the first visit to the first week.
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const store = vi.hoisted(() => ({ doc: null as any, settings: null as any, profiles: [] as any[] }));
const api = vi.hoisted(() => ({
  getFirstWeek: vi.fn(async () => structuredClone(store.doc)),
  updateFirstWeek: vi.fn(async ({ done, ...rest }: any) => { store.doc = { ...store.doc, ...rest, done: { ...store.doc?.done, ...done } }; }),
  updateSettings: vi.fn(async (change: any) => { store.settings = { ...store.settings, ...change }; }), setReturnDays: vi.fn(async () => {}),
  getSetupHandover: vi.fn(async () => null as any), getShippingProfiles: vi.fn(async () => store.profiles), createShippingProfile: vi.fn(async (p: any) => { store.profiles = [p]; }),
  createBook: vi.fn(async (b: any) => ({ ...b, id: "own-1" })), platformPayments: vi.fn(async (_what: string): Promise<any> => ({})), getPages: vi.fn(async () => []),
  customDomains: vi.fn(async () => ({ domains: [], max: 3 })),
}));
const features = vi.hoisted(() => ({ on: ["newstart", "startsite", "drawings", "firstweek"] as string[] | null }));
const look = vi.hoisted(() => ({ applyChosenLook: vi.fn(async (..._: any[]) => {}), followEmailTheme: vi.fn(async () => {}) }));
const site = vi.hoisted(() => ({ publishWebsite: vi.fn(async () => {}), publishChosenWebsite: vi.fn(async () => {}) }));
const seen = vi.hoisted(() => ({ markTourSeen: vi.fn(), markTourSeenOnAccount: vi.fn(async () => {}) }));
vi.mock("../api", () => ({ adminApi: api }));
vi.mock("../featuresApi", async (real) => ({ ...(await real<any>()), useStartParts: () => features.on }));
vi.mock("../chooseLook", () => look);
vi.mock("./publishWebsite", () => site);
vi.mock("../guides/seen", () => seen);
vi.mock("../bookPhotoUpload", () => ({ uploadBookPhoto: vi.fn(async () => ({ url: "https://photos.example/mug.webp" })) }));
vi.mock("./startDrawing", () => ({ drawingFile: vi.fn(async () => new File(["x"], "drawing.png", { type: "image/png" })) }));
vi.mock("./LiveShop", () => ({ LiveShop: () => null, default: () => null }));
vi.mock("../launchCheck", () => ({ UNCHECKED_MESSAGE: "x", blockersBeforeOpening: vi.fn(async () => []) }));
vi.mock("../inventoryLinkApi", () => ({ inventoryLinkApi: { links: async () => ({}) } }));
const bookings = vi.hoisted(() => ({ on: false }));
vi.mock("../shopTypeApi", () => ({ shopTypeData: { bookingsOn: async () => bookings.on } }));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
URL.createObjectURL ??= () => "blob:x"; URL.revokeObjectURL ??= () => {};
const { shopProfile } = await import("../../../lib/shopProfile");
const { setThemeBackend } = await import("../themeStore");
const studio = { draft: {} as any, rev: 1 };
setThemeBackend({ open: async () => ({ ...studio, savedThemes: [] }), watch: () => () => {} } as any);
const { bookingsData } = await import("../bookingsApi");
bookingsData.readSetup = async () => ({ services: [], settings: { live: false, hours: [] } as any, saved: true });
(shopProfile as any).payments = { provider: "stripe", mode: "platform" };
const { SetupStart } = await import("./SetupStart");
await Promise.all([import("./OpenShopDialog"), import("./BringShopStage"), import("./startSetup"), import("../bookingsApi")]);

let root: Root | null = null;
const NEW = { plan: "both", publishes: "other", sells: "other", country: "CA", productGroups: ["home"], offer: { at: "then" } };
const SET = { welcome: { theme: "starter-homeware", at: "then", firstRun: true }, done: { startSet: "then" } };
const mug = { id: "own-1", title: "Speckled mug", retailPrice: 32, status: "published" };
const block = (id: string) => ({ id, status: "block", label: id, tab: "payments" });
const half = { provider: "stripe", detailsSubmitted: false, needs: [{ words: "your bank details", pastDue: false }] };
const base = () => ({ books: [] as any[], orders: [], readiness: [block("books"), block("card-account")], shippingProfiles: [], account: half as any });
beforeEach(() => {
  window.history.replaceState(null, "", "/admin"); localStorage.clear();
  features.on = ["newstart", "startsite", "drawings", "firstweek"]; store.profiles = []; studio.draft = {}; studio.rev = 1;
  store.settings = { info: { name: "Fern & Kiln", email: "hi@fern.example" }, location: { country: "Canada" }, policies: {}, design: { showUnderConstruction: true } };
});
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ""; vi.clearAllMocks(); });
const flush = async (n = 14) => { for (let i = 0; i < n; i++) await act(async () => { await new Promise((r) => setTimeout(r, 0)); }); };
const text = () => document.body.textContent || "";
const button = (label: string) => [...document.querySelectorAll("button")].find((b) => b.textContent?.trim() === label) as HTMLButtonElement;
const card = (id: string) => document.querySelector<HTMLElement>(`[data-card=${id}]`), row = (id: string) => document.querySelector<HTMLElement>(`[data-row=${id}]`);
const press = async (el: Element | null | undefined) => { expect(el, "the button").toBeTruthy(); await act(async () => { (el as HTMLElement).click(); }); await flush(); };
const type = (label: string, value: string) => {
  const l = [...document.querySelectorAll("label")].find((el) => el.textContent?.trim() === label)!, el = document.getElementById(l.htmlFor) as HTMLInputElement;
  Object.getOwnPropertyDescriptor(el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype, "value")!.set!.call(el, value);
  act(() => { el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? "change" : "input", { bubbles: true })); });
};
let props: any = {};
const draw = async (more: any = {}) => { props = { ...props, ...more }; act(() => root!.render(h(SetupStart, { ...props, settings: store.settings } as any))); await flush(); };
const mount = async (doc: any, more: any = {}) => {
  store.doc = doc;
  const host = document.createElement("div"); document.body.append(host);
  root = createRoot(host);
  props = { ...base(), onSettingsChanged: async () => {}, ...more };
  await draw();
};

describe("a shop that sign-up never asked", () => {
  const { offer: _asked, productGroups: _none, ...UNASKED } = NEW;
  const tile = (id: string) => document.querySelector<HTMLElement>(`[data-pick=${id}]`);
  it("asks sign-up's question, never today's page, then puts the fitting website on by itself", async () => {
    await mount(UNASKED);
    expect(document.querySelector("[data-start-offer]")).not.toBeNull();
    expect(document.querySelector("[data-offer-stage]")).toBeNull();
    expect(text()).not.toContain("you can choose next");
    expect(tile("beauty")).toBeNull();
    expect(button("Continue").disabled).toBe(true);
    expect(look.applyChosenLook).not.toHaveBeenCalled();
    await press(tile("home"));
    await press(button("Continue"));
    expect(store.doc).toMatchObject({ sells: "other", productGroups: ["home"], offer: { at: expect.any(String) } });
    expect(look.applyChosenLook).toHaveBeenCalledTimes(1);
    expect(text()).toContain("Where do you want to start?");
  });
  it("Skip is remembered, so it is never asked twice", async () => {
    await mount(UNASKED);
    await press(button("Skip"));
    expect(store.doc.offer.at).toBeTruthy();
    expect(text()).toContain("Where do you want to start?");
  });
  it("what people book is there once the shop takes bookings", async () => {
    bookings.on = true;
    await mount(UNASKED);
    await press(tile("classes"));
    await press(button("Continue"));
    expect(store.doc).toMatchObject({ sells: "lessons" });
    bookings.on = false;
  });
  it("with the switch off, today's page asks", async () => {
    features.on = [];
    await mount(UNASKED);
    expect(document.querySelector("[data-offer-stage]")).not.toBeNull();
    expect(document.querySelector("[data-start-offer]")).toBeNull();
  });
});

describe("the first visit", () => {
  it("puts on a website that fits and fills in delivery and policies, once, then asks where to start", async () => {
    await mount(NEW);
    expect(look.applyChosenLook.mock.calls[0][0].id).toMatch(/^(starter|juniper|aurel)/);
    expect(site.publishWebsite).toHaveBeenCalledTimes(1);
    expect(store.doc.welcome).toMatchObject({ firstRun: true });
    expect(Object.keys(store.settings.policies).sort()).toEqual(["privacy", "returns", "shipping", "terms"]);
    expect(store.profiles).toHaveLength(1);
    expect(store.doc.done.startSet).toBeTruthy();
    expect(text()).toContain("Where do you want to start?");
    expect(["yours", "product", "pay"].every((id) => card(id))).toBe(true);
    // The welcome window never opens over it: the tour has a strip of its own.
    expect(seen.markTourSeen).toHaveBeenCalled();
    act(() => root!.unmount()); root = null; vi.clearAllMocks();
    await mount(store.doc);
    expect(look.applyChosenLook).not.toHaveBeenCalled();
    expect(api.createShippingProfile).not.toHaveBeenCalled();
  });

  it("the website that wouldn't go on is a card, not a dead end, and is tried again next time", async () => {
    look.applyChosenLook.mockRejectedValueOnce(new Error("offline"));
    await mount(NEW);
    expect(card("look")?.textContent).toContain("Choose your website");
    expect(store.doc.welcome).toBeUndefined();
    expect(store.doc.done?.startSet).toBeUndefined();
  });

  it("with A website from the start off, choosing one is the first card", async () => {
    features.on = ["newstart"];
    await mount(NEW);
    expect(look.applyChosenLook).not.toHaveBeenCalled();
    expect(card("look")).toBeTruthy();
  });

  it("never writes over words or prices the owner already has", async () => {
    store.settings.policies = { returns: "All sales final." }; store.profiles = [{ id: "mine" }];
    await mount({ ...NEW, welcome: SET.welcome }, { shippingProfiles: store.profiles });
    expect(store.settings.policies.returns).toBe("All sales final.");
    expect(api.createShippingProfile).not.toHaveBeenCalled();
    expect(look.applyChosenLook).not.toHaveBeenCalled();
  });

  it("leaves a design the owner has worked on alone, and one from a shop that was open before", async () => {
    studio.rev = 4;
    await mount(NEW);
    expect(look.applyChosenLook).not.toHaveBeenCalled();
    expect(card("look")).toBeTruthy();
    expect(store.doc.done.startSet).toBeTruthy();
    // Even one that wears the same website.
    act(() => root!.unmount()); root = null; document.body.innerHTML = ""; vi.clearAllMocks();
    studio.draft = { themeBase: { id: "juniper-slow-season" } };
    await mount({ ...NEW, productGroups: [], sells: "other" });
    expect(site.publishWebsite).not.toHaveBeenCalled();
    act(() => root!.unmount()); root = null; document.body.innerHTML = ""; studio.rev = 1; studio.draft = {}; vi.clearAllMocks();
    await mount({ ...NEW, finalCheck: { at: "2026-12-01T00:00:00Z", opened: true } });
    expect(look.applyChosenLook).not.toHaveBeenCalled();
    expect(api.updateSettings).not.toHaveBeenCalled();
  });

  it("a shop without the switch, or whose switches can't be told yet, sees today's Home or waits", async () => {
    features.on = [];
    await mount({ ...NEW, ...SET });
    expect(document.querySelector("[data-start-home]")).toBeNull();
    expect(document.querySelector("[data-setup-home]")).toBeTruthy();
    expect(seen.markTourSeen).not.toHaveBeenCalled();
    act(() => root!.unmount()); root = null; document.body.innerHTML = "";
    features.on = null;
    await mount({ ...NEW, ...SET });
    expect(document.querySelector("[data-setup-home], [data-start-home]")).toBeNull();
    expect(text()).toContain("Opening Home");
  });
});

describe("a first product", () => {
  it("left halfway is kept, named on Home, and carries on; saved, it has its own moment", async () => {
    await mount({ ...NEW, ...SET });
    await press(card("product"));
    type("Title", "Speckled mug"); type("How many you have", "8");
    expect(text()).toContain("Kept");
    await press(button("Finish later"));
    expect(card("product")?.textContent).toContain("Finish Speckled mug");
    await press(card("product"));
    expect((document.querySelector("[data-start-part=name] input") as HTMLInputElement).value).toBe("Speckled mug");
    await press(button("Put it in my shop"));
    expect(text()).toContain("Add a photo, or use a drawing for now.");
    await press(button("Use a drawing for now"));
    expect(text()).toContain("The drawing stays until you add a photo.");
    await press(button("Put it in my shop"));
    expect(text()).toContain("Add a price above 0.");
    type("Price", "32");
    await press(button("Put it in my shop"));
    expect(api.createBook).toHaveBeenCalledWith(expect.objectContaining({ title: "Speckled mug", retailPrice: 32, stockLevel: 8, status: "published" }));
    expect(document.querySelector("[data-start-made=product]")?.textContent).toContain("Speckled mug is in your shop");
    expect(text()).toContain("The drawing stays until you add your own photo.");
    await draw({ books: [mug], readiness: [block("card-account")] });
    // Added by hand: nothing "came over", now or once the shop is open.
    await press(button("Go to Home"));
    expect(row("product")?.textContent).toContain("Speckled mug");
    expect(row("rest")).toBeNull();
    await press(row("product"));
    await press(button("Add another book") ?? button("Add another product") ?? button("Add another item"));
    // A fresh page: the one that was saved is not offered again.
    expect((document.querySelector("[data-start-part=name] input") as HTMLInputElement).value).toBe("");
  });

  it("the products picked while signing up wait on the card, and open where they are brought in", async () => {
    api.getSetupHandover.mockResolvedValueOnce({ file: { name: "old shop.csv", rows: 10, parts: 1, at: "2026-12-27T00:00:00Z" } });
    await mount({ ...NEW, ...SET });
    expect(card("product")?.textContent).toContain("Bring in your 10 products");
    await press(card("product"));
    expect(document.querySelector("[data-start-part=photo]")).toBeNull();
    expect(button("Show me how")).toBeUndefined();
  });

  it("with drawings off, asks for a photo as it does today", async () => {
    features.on = ["newstart"];
    await mount({ ...NEW, ...SET });
    await press(card("product"));
    expect(button("Use a drawing for now")).toBeUndefined();
    await press(button("Put it in my shop"));
    expect(text()).toContain("Add a photo so shoppers can see");
  });

  it("a save that fails keeps everything typed", async () => {
    api.createBook.mockRejectedValueOnce(new Error("offline"));
    await mount({ ...NEW, ...SET });
    await press(card("product"));
    type("Title", "Speckled mug"); type("Price", "32");
    await press(button("Use a drawing for now"));
    await press(button("Put it in my shop"));
    expect(document.querySelector(".rp-stage-error")).toBeTruthy();
    await press(button("Finish later"));
    expect(card("product")?.textContent).toContain("Finish Speckled mug");
  });
});

describe("a first service", () => {
  it("left halfway keeps how it is paid for, and Home in the menu goes back to Home", async () => {
    await mount({ ...NEW, ...SET, publishes: "hair", sells: "hair", productGroups: [] });
    await press(card("service"));
    type("Name", "Cut and finish"); type("Price", "65");
    await press(button("Take payment when they book"));
    type("When people pay", "deposit"); type("Deposit", "20");
    await act(async () => { window.dispatchEvent(new Event("rp-home-asked")); }); await flush();
    expect(card("service")?.textContent).toContain("Finish Cut and finish");
    await press(card("service"));
    expect([...document.querySelectorAll<HTMLInputElement>("input")].map((i) => i.value)).toContain("20");
  });
});

describe("getting paid", () => {
  const paidPage = async (answer: any, doc: any = {}) => {
    api.platformPayments.mockResolvedValue(answer);
    await mount({ ...NEW, ...SET, ...doc, done: { ...SET.done, ...doc.done } }, { account: answer });
    return () => press(card("pay") ?? row("pay"));
  };
  it("says what to have nearby, and stopping halfway says where it left off", async () => {
    await (await paidPage(half))();
    expect(text()).toContain("Have these nearby");
    act(() => root!.unmount()); root = null; document.body.innerHTML = ""; window.history.replaceState(null, "", "/admin");
    const open = await paidPage(half, { done: { payStarted: "then" } });
    expect(card("pay")?.textContent).toContain("Finish getting paid");
    await open();
    expect(text()).toContain("You're halfway.");
    expect(button("Carry on with Stripe")).toBeTruthy();
  });
  it("while Stripe checks there is nothing to do here, and Home says who it is waiting for", async () => {
    const checking = { provider: "stripe", detailsSubmitted: true, chargesEnabled: false, needs: [] };
    api.platformPayments.mockResolvedValue(checking);
    await mount({ ...NEW, ...SET }, { account: checking, books: [mug], readiness: [block("card-account")] });
    expect(text()).toContain("Just waiting for Stripe");
    expect(button("Try a practice order")).toBeTruthy();
    await press(row("pay"));
    expect(text()).toContain("Nothing for you to do.");
    expect(text()).not.toContain("We'll email you");
    expect(button("Carry on with Stripe")).toBeUndefined();
  });
});

describe("coming back", () => {
  it("a setup email opens the page it names, once", async () => {
    window.history.replaceState(null, "", "/admin#overview/start/product");
    await mount({ ...NEW, ...SET });
    expect(document.querySelector("[data-start-part=photo]")).toBeTruthy();
    expect(window.location.hash).toBe("#overview");
  });
  it("the tour's strip goes for good once taken or closed", async () => {
    await mount({ ...NEW, ...SET });
    const asked = vi.fn(); window.addEventListener("rp-guide-asked", asked);
    await press(button("Take the tour"));
    window.removeEventListener("rp-guide-asked", asked);
    expect(asked.mock.calls[0][0].detail.stops).toHaveLength(6);
    expect(store.doc.done.startTour).toBeTruthy();
    expect(button("Take the tour")).toBeUndefined();
  });
  it("a shop that moved in has the rest of its old shop on one page", async () => {
    await mount({ ...NEW, ...SET, bring: { at: "then", from: "online" } }, { books: [mug] });
    await press(row("rest"));
    expect(document.querySelectorAll("[data-part]")).toHaveLength(4);
    await press(document.querySelector("[aria-label='I had none: Gift cards']"));
    expect(store.doc.done["move-giftcards"]).toBeTruthy();
    expect(document.querySelectorAll("[data-part]")).toHaveLength(3);
  });
});

describe("open, and after", () => {
  const ready = { books: [mug], readiness: [], shippingProfiles: [{ zones: [{ rates: [{ base: 9 }] }] }], account: { provider: "stripe", detailsSubmitted: true, chargesEnabled: true, payoutsEnabled: true } };
  it("opens onto its own page with the link, then Home is the first week", async () => {
    store.settings.location = { street: "18 Water Street", city: "Toronto", zip: "M5V 2T6", country: "Canada" };
    store.settings.policies = { shipping: "a", returns: "b", privacy: "c", terms: "d" };
    const lead = document.createElement("div"), list = document.createElement("div"); document.body.append(lead, list);
    const onWeek = vi.fn(), onView = vi.fn();
    await mount({ ...NEW, ...SET }, { ...ready, weekLead: lead, weekList: list, onWeek, onView, onSetWall: async () => { store.settings = { ...store.settings, design: { showUnderConstruction: false } }; return true; } });
    expect(text()).toContain("Fern & Kiln is ready to open");
    await press(document.querySelector(".rp-start-lead .rp-setup-pill"));
    await press([...document.querySelectorAll("[role=dialog] button")].find((b) => b.textContent === "Open my shop"));
    expect(text()).toContain("Fern & Kiln is open");
    expect(onView).toHaveBeenLastCalledWith("page");
    expect(store.doc.finalCheck).toMatchObject({ opened: true });
    await press(button("Go to Home"));
    expect(onWeek).toHaveBeenLastCalledWith(true);
    expect(lead.textContent).toContain("Send your link to five people you know");
    await press([...lead.querySelectorAll("button")].find((b) => b.textContent === "I've sent it"));
    expect(store.doc.done.tell).toBeTruthy();
    expect(lead.textContent).toContain("Put your link where people follow you");
    await press([...lead.querySelectorAll("button")].find((b) => b.textContent === "Skip this one"));
    expect(list.textContent).toContain("Skipped");
  });
});
