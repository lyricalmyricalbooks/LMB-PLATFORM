// @vitest-environment jsdom
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  getFirstWeek: vi.fn(), updateFirstWeek: vi.fn(async (_change: any) => {}), updateSettings: vi.fn(async (_change: any) => {}), setReturnDays: vi.fn(async () => {}),
  getSetupHandover: vi.fn(async () => null as any), getSetupHandoverFile: vi.fn(async (_parts: number) => ""),
  getPublicSettings: vi.fn(async () => null), getShippingProfiles: vi.fn(async () => [] as any[]), createShippingProfile: vi.fn(async (_p: any) => {}),
  customDomains: vi.fn(async (_step: string, _name?: string): Promise<any> => ({ domains: [], max: 3 })), getBooks: vi.fn(async () => [] as any[]),
}));
const checks = vi.hoisted(() => ({ UNCHECKED_MESSAGE: "Your shop couldn't be checked. Look at your connection and try again.", blockersBeforeOpening: vi.fn(async () => [] as any[] | null) }));
const site = vi.hoisted(() => ({ publishWebsite: vi.fn(async () => {}), publishChosenWebsite: vi.fn(async () => {}) }));
vi.mock("../api", () => ({ adminApi: api }));
// Every shop here has today's setup; startHome.test.tsx has the new way to start.
vi.mock("../featuresApi", async (real) => { const none: any[] = []; return { ...(await real<any>()), useStartParts: () => none }; });
vi.mock("../launchCheck", () => checks);
vi.mock("./publishWebsite", () => site);
vi.mock("./LiveShop", () => ({ LiveShop: () => null, default: () => null }));
vi.mock("../inventoryLinkApi", () => ({ inventoryLinkApi: { links: async () => ({}) } }));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const { SetupStart } = await import("./SetupStart");
const { askToOpen, getRunLeft } = await import("./firstStep");
// Loaded before any test's clock starts: on a slow machine the first test timed out waiting for them.
await Promise.all([import("./OpenShopDialog"), import("./LookStage"), import("../bookingsApi")]);

let root: Root | null = null;
beforeEach(() => { window.history.replaceState(null, ""); });
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ""; vi.clearAllMocks(); });
const flush = async () => { for (let i = 0; i < 12; i++) await act(async () => { await new Promise(r => setTimeout(r, 0)); }); };
const settings = { info: { name: "Juniper Goods", email: "hi@juniper.example" }, location: { street: "1 Example St", city: "Toronto", zip: "M5V 2T6", country: "Canada" }, policies: { shipping: "a", returns: "b", privacy: "c", terms: "d" }, design: { showUnderConstruction: true } };
const block = (id: string, tab = "payments") => ({ id, status: "block", label: id, tab });
const base = { books: [], orders: [], readiness: [block("books"), block("payments")], settings };
const NEW = { plan: "both", publishes: "other", country: "CA", offer: { at: "then" } };
const WEBSITE = { welcome: { theme: "starter-warehouse", at: "then", firstRun: true } };
const mug = { id: "m", title: "Speckled mug", retailPrice: 32 };
const READY = { books: [mug], readiness: [], shippingProfiles: [{ zones: [{ rates: [{ base: 9 }] }] }] };
const mount = async (doc: any, props: any = {}) => {
  api.getFirstWeek.mockResolvedValue(doc);
  const host = document.createElement("div"); document.body.append(host);
  root = createRoot(host);
  act(() => root!.render(h(SetupStart, { ...base, ...props } as any)));
  await flush();
};
const button = (label: string) => [...document.querySelectorAll("button")].find((b) => b.textContent?.trim() === label) as HTMLButtonElement | undefined;
const press = async (el: Element | null | undefined) => { await act(async () => { (el as HTMLElement).click(); }); await flush(); };
const tile = (id: string) => document.querySelector(`[data-tile=${id}]`) as HTMLElement;
const text = () => document.body.textContent || "";
// Form helpers: a press types into the labelled fields, so the tests do the same.
const field = (label: string) => {
  const l = [...document.querySelectorAll("label")].find(el => el.textContent?.trim() === label);
  return (l ? document.getElementById(l.htmlFor) : null) as HTMLInputElement | HTMLSelectElement | null;
};
const fill = (label: string, value: string) => {
  const el = field(label)!;
  const isSelect = el instanceof HTMLSelectElement;
  Object.getOwnPropertyDescriptor(isSelect ? HTMLSelectElement.prototype : HTMLInputElement.prototype, "value")!.set!.call(el, value);
  act(() => { el.dispatchEvent(new Event(isSelect ? "change" : "input", { bubbles: true })); });
};
const waitFor = async (check: () => boolean) => {
  for (let i = 0; i < 200 && !check(); i++) await act(async () => { await new Promise(r => setTimeout(r, 25)); });
};


describe("Home's setup cards", () => {
  it("a shop with no setup document, and a stockroom-only one, see nothing", async () => {
    await mount(null);
    expect(text()).toBe("");
    act(() => root?.unmount()); root = null;
    await mount({ plan: "stockroom" });
    expect(document.querySelector("[data-tile]")).toBeNull();
  });

  it("shows every card at once, counts what opening needs, and saves the progress the emails read", async () => {
    const onView = vi.fn();
    await mount(NEW, { onView });
    expect(["product", "pay", "delivery", "address"].every((id) => tile(id))).toBe(true);
    expect(text()).toContain("Choose your website");
    expect(text()).toContain("Let's get Juniper Goods open");
    expect(getRunLeft()).toBe(3);
    expect(onView).toHaveBeenLastCalledWith("board");
    expect(api.updateFirstWeek).toHaveBeenCalledWith({ progress: { steps: expect.any(Array), done: [], at: expect.any(String) } });
  });

  it("never says to do for something Home is still reading", async () => {
    await mount(NEW, { books: null, readiness: null });
    expect(document.querySelector("[data-tile]")).toBeNull();
    expect(getRunLeft()).toBeNull();
  });

  it("the cards still show when the shop can't be read, with a way to try again", async () => {
    const onRetrySettings = vi.fn();
    await mount(NEW, { books: null, readiness: null, failed: true, onRetrySettings });
    expect(tile("product")).not.toBeNull();
    await press(button("Try again"));
    expect(onRetrySettings).toHaveBeenCalled();
  });

  it("a read of the setup answers that fails offers Try again", async () => {
    api.getFirstWeek.mockRejectedValue(new Error("offline"));
    const host = document.createElement("div"); document.body.append(host);
    root = createRoot(host);
    act(() => root!.render(h(SetupStart, base as any)));
    await flush();
    expect(text()).toContain("couldn't be read");
    api.getFirstWeek.mockResolvedValue(NEW);
    await press(button("Try again"));
    expect(tile("product")).not.toBeNull();
  });
});

describe("a card's page", () => {
  it("opens inside the admin, and Home goes back with nothing saved", async () => {
    const onView = vi.fn();
    await mount({ ...NEW, ...WEBSITE, progress: undefined }, { onView });
    api.updateFirstWeek.mockClear();
    await press(tile("delivery"));
    expect(document.querySelector("[data-setup-page]")).not.toBeNull();
    expect(onView).toHaveBeenLastCalledWith("page");
    await press(document.querySelector(".rp-setup-back"));
    await waitFor(() => !!tile("delivery"));
    expect(document.querySelector("[data-setup-page]")).toBeNull();
    expect(api.updateFirstWeek).not.toHaveBeenCalled();
  });

  it("the free web address is kept with one press, and the card is done", async () => {
    await mount({ ...NEW, ...WEBSITE });
    await press(tile("address"));
    await press(document.querySelector("[data-wizard-primary]"));
    await waitFor(() => !!tile("address"));
    expect(api.updateFirstWeek).toHaveBeenCalledWith({ done: { address: expect.any(String) } });
    expect(tile("address").textContent).toContain("The free one");
    expect(text()).toContain("Your address is ready. What's next?");
  });

  it("an address of their own opens the same steps as Settings, and one started before carries on", async () => {
    const list = { domains: [{ name: "juniper.example", state: "waiting_dns" }, { name: "www.juniper.example", state: "waiting_dns", sendsTo: "juniper.example" }], max: 3, finds: true };
    api.customDomains.mockImplementation(async (step: string) => (step === "list" ? list : { name: "juniper.example", state: "securing", records: [] }));
    await mount({ ...NEW, ...WEBSITE });
    await press(tile("address"));
    expect(document.querySelector("[role=radio][aria-checked=true]")?.textContent).toContain("juniper.example");
    await press(document.querySelector("[data-wizard-primary]"));
    await waitFor(() => !!document.querySelector("[data-web-address-flow]"));
    await waitFor(() => text().includes("Adding the padlock now"));
    await press(button("Close"));
    await waitFor(() => !!tile("address"));
    expect(api.updateFirstWeek.mock.calls.filter(([c]) => c.done), "not ticked off until it is open").toEqual([]);
    api.customDomains.mockImplementation(async () => ({ domains: [], max: 3 }));
  });

  it("a shop that wasn't asked what it sells is asked first; ticking books turns the book tools on, in one save", async () => {
    await mount({ plan: "both", publishes: "other", country: "CA" });
    expect(document.querySelector("[data-offer-stage]")).not.toBeNull();
    await press(document.querySelector("[data-wizard-primary]"));
    expect(text()).toContain("Pick at least one kind of thing you sell.");
    await press(document.querySelector("[data-offer-group=art]"));
    await press(document.querySelector("[data-offer-books]"));
    await press(document.querySelector("[data-wizard-primary]"));
    expect(api.updateFirstWeek).toHaveBeenCalledWith({ sells: "books", productGroups: ["art", "books"], offer: { at: expect.any(String) } });
    await waitFor(() => !!tile("product"));
    expect(document.querySelector("[data-offer-stage]")).toBeNull();
  });

  it("a failed save keeps the page open with a plain message", async () => {
    await mount({ plan: "both", publishes: "other", country: "CA" });
    api.updateFirstWeek.mockRejectedValue(new Error("offline"));
    await press(document.querySelector("[data-offer-group=art]"));
    await press(document.querySelector("[data-wizard-primary]"));
    expect(document.querySelector("[role=alert]")).not.toBeNull();
    expect(document.querySelector("[data-offer-stage]")).not.toBeNull();
    api.updateFirstWeek.mockResolvedValue(undefined);
  });
});

describe("What was set up before the shop existed (code plan 18.9)", () => {
  const kept = { pressId: "press-moth", look: "press-riso", at: "then", file: { name: "my mugs.csv", rows: 1, at: "2026-11-03T09:00:00.000Z", parts: 2 } };

  it("a file from setup is offered on the products page", async () => {
    api.getSetupHandover.mockResolvedValueOnce(kept);
    api.getSetupHandoverFile.mockResolvedValueOnce("Name,Price,In stock\nBlue mug,20,3\n");
    await mount({ ...NEW, ...WEBSITE });
    await press(tile("product"));
    // Read already: nothing to choose or open again.
    await waitFor(() => text().includes("my mugs.csv"));
    expect(text()).toContain("1 product");
  });

  it("one that arrived later has its own card, until the owner chooses", async () => {
    api.getSetupHandover.mockResolvedValueOnce(kept);
    await mount({ ...NEW, ...WEBSITE, bring: { at: "then" } });
    expect(text()).toContain("Your file from setup is here");
    await press(button("I don't need it"));
    expect(api.updateFirstWeek).toHaveBeenCalledWith({ done: { setupFile: expect.any(String) } });
    expect(text()).not.toContain("Your file from setup is here");
  });
});

describe("Open your shop", () => {
  const open = async (props: any = {}, doc: any = { ...NEW, ...WEBSITE }) => {
    const onSetWall = vi.fn(async () => true);
    await mount(doc, { ...READY, onSetWall, ...props });
    await press(document.querySelector(".rp-setup-open"));
    await waitFor(() => !!button("Not yet"));
    return onSetWall;
  };
  const confirm = () => press([...document.querySelectorAll("[role=dialog] button")].find((b) => b.textContent === "Open my shop"));

  it("stays off, and says why, until the shop has what a sale needs", async () => {
    await mount({ ...NEW, ...WEBSITE });
    expect((document.querySelector(".rp-setup-open") as HTMLButtonElement).disabled || document.querySelector(".rp-setup-open")!.getAttribute("aria-disabled") === "true").toBe(true);
    expect(text()).toContain("Still needs");
  });

  it("asks first, checks again, opens, celebrates, and records it once so the setup emails stop", async () => {
    const onSetWall = await open();
    expect(text()).toContain("Open Juniper Goods?");
    expect(onSetWall).not.toHaveBeenCalled();
    await confirm();
    expect(checks.blockersBeforeOpening).toHaveBeenCalledTimes(1);
    expect(onSetWall).toHaveBeenCalledWith(false);
    expect(text()).toContain("Juniper Goods is open");
    expect(api.updateFirstWeek.mock.calls.filter(([c]) => c.finalCheck)).toEqual([[{ finalCheck: { at: expect.any(String), opened: true } }]]);
  });

  it("never opens when the fresh check finds something, or can't be read", async () => {
    checks.blockersBeforeOpening.mockResolvedValueOnce(null);
    const onSetWall = await open();
    await confirm();
    expect(text()).toContain("couldn't be checked");
    checks.blockersBeforeOpening.mockResolvedValueOnce([block("colophon-terms", "agree-terms")]);
    await confirm();
    expect(text()).toContain("Agree to Colophon's terms");
    expect(onSetWall).not.toHaveBeenCalled();
  });

  it("asks for the address and fills in the policies and delivery it still needs", async () => {
    const bare = { ...settings, location: {}, policies: {} };
    const onSetWall = await open({ settings: bare, shippingProfiles: [], readiness: [block("policies"), block("shipping")] });
    await confirm();
    expect(onSetWall).not.toHaveBeenCalled();
    expect(api.updateSettings).not.toHaveBeenCalled();
    fill("Street address", "12 Queen Street"); fill("City", "Toronto"); fill("Postal code", "M5H 2N2");
    await confirm();
    expect(api.updateSettings).toHaveBeenCalledWith(expect.objectContaining({
      location: expect.objectContaining({ street: "12 Queen Street", zip: "M5H 2N2", country: "Canada" }),
      policies: { shipping: expect.any(String), returns: expect.stringContaining("30 days"), privacy: expect.any(String), terms: expect.any(String) },
    }));
    expect(api.setReturnDays).toHaveBeenCalledWith(30);
    expect(api.createShippingProfile).toHaveBeenCalledTimes(1);
    expect(onSetWall).toHaveBeenCalledWith(false);
  });

  it("policies written before the shop had an address get it, also when it was typed in Settings", async () => {
    const { starterFacts, starterPolicy } = await import("../starterPolicies"), { currentSells } = await import("../sells");
    const facts = starterFacts({ ...settings, location: { country: "Canada" }, design: { copy: { seoReturnDays: "30" } } }, currentSells(NEW as any), "Stripe");
    const before = Object.fromEntries((["shipping", "privacy", "terms"] as const).map((k) => [k, starterPolicy(k, facts)]));
    await open({ settings: { ...settings, policies: { ...before, returns: "Mine" } } }, { ...NEW, ...WEBSITE, done: { startSet: "then" } });
    await confirm();
    const saved = (api.updateSettings.mock.calls as any[])[0][0].policies;
    expect(saved.returns).toBe("Mine");
    expect(saved.shipping).toContain("1 Example St");
  });

  it("the top bar's Open button opens the same window", async () => {
    await mount({ ...NEW, ...WEBSITE }, READY);
    act(() => askToOpen());
    await waitFor(() => !!button("Not yet"));
    expect(text()).toContain("Open Juniper Goods?");
  });
});

describe("an open shop", () => {
  const openShop = { ...settings, design: { showUnderConstruction: false } };
  it("has Grow your shop as one row of Home's When you have a minute tile, never a card, and the top bar has no count", async () => {
    const minuteSlot = document.createElement("ul"), onMinute = vi.fn();
    document.body.append(minuteSlot);
    await mount({ ...NEW, ...WEBSITE }, { settings: openShop, minuteSlot, onMinute });
    expect(document.querySelector("[data-tile]")).toBeNull();
    expect(minuteSlot.textContent).toContain("Grow your shop");
    expect(minuteSlot.children).toHaveLength(1);
    expect(onMinute).toHaveBeenLastCalledWith(1);
    minuteSlot.remove();
    expect(getRunLeft()).toBeNull();
  });
});

describe("The first order (sign-up to open shop plan, move 5)", () => {
  const OLD_SHOP = { plan: "both", welcome: { theme: "press-zine", at: "now" } };
  const order = { id: "o1", paymentStatus: "paid", createdAt: "2026-11-25T10:00:00Z", total: 18, customer: { name: "Ada Lovelace" }, items: [{ id: "b", title: "Moth Notes" }] };

  it("celebrates the first real order once the run is over, and Done puts it away for good", async () => {
    await mount(OLD_SHOP, { orders: [order] });
    expect(document.querySelector("[data-first-order]")?.textContent).toContain("Ada just bought from you.");
    await act(async () => { button("Done")!.click(); });
    await flush();
    expect(api.updateFirstWeek).toHaveBeenCalledWith({ done: { firstOrder: expect.any(String) } });
    expect(document.querySelector("[data-first-order]")).toBeNull();
  });

  it("stays away for a practice order and once put away", async () => {
    await mount({ offer: { at: "then" }, ...OLD_SHOP, done: { firstOrder: "then" } }, { orders: [order] });
    expect(document.querySelector("[data-first-order]")).toBeNull();
    act(() => root?.unmount()); root = null;
    await mount(OLD_SHOP, { orders: [{ ...order, isTest: true }] });
    expect(document.querySelector("[data-first-order]")).toBeNull();
  });
});
