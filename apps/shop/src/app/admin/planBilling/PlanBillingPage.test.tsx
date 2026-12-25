// @vitest-environment jsdom
// Settings › Plan and billing against a pretend platform: the next bill, the plan and its extras, changing plan through
// its preview, saved cards, Pay now after a decline, what it costs to run, billing details, bills, a quiet month, and a
// paid plan's change sent to the account page to finish with two-step sign-in.
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../lib/firebase", () => ({ db: {}, auth: { currentUser: { getIdToken: async () => "pass" } } }));
vi.mock("../ordersCache", () => ({ getOrdersCached: async () => [] }));
vi.mock("../takeoutRun", () => ({ downloadShop: async () => "" }));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const { PlanBillingPage: Page } = await import("./PlanBillingPage");
const { adminApi } = await import("../api");
const { ToastProvider } = await import("../riso/components");
const { CloseShopCard } = await import("../CloseShopCard");

const PLAN = {
  plan: "both", state: "trial", access: "open", trialEnd: "2026-11-17T12:00:00Z", nextPaymentAt: null, hasCard: true, cancelAtPeriodEnd: false, endsAt: null,
  paymentWay: "monthly", link: "https://platform.example/account/billing?shop=moth-press", hub: "https://platform.example/api/shop-billing/", shopId: "moth-press", closing: null,
} as const;

function status(over: Record<string, unknown> = {}) {
  return {
    plan: "both", planName: "Shop and stockroom", price: "$39.00", plusTax: true, status: "trialing", access: "open", trialEnd: "2026-11-17T12:00:00Z", trialDaysLeft: 14,
    currentPeriodEnd: null, nextPaymentAt: "2026-11-17T12:00:00Z", cancelAtPeriodEnd: false, hasCard: true, card: { brand: "visa", last4: "4242", expMonth: 12, expYear: 2030, words: "Visa ending 4242" },
    appsClosing: null, plans: [{ plan: "shop", name: "Shop", price: "$29.00", apps: ["shop"] }, { plan: "stockroom", name: "Stockroom", price: "$19.00", apps: ["stockroom"] }, { plan: "both", name: "Shop and stockroom", price: "$39.00", apps: ["shop", "stockroom"] }],
    paymentWay: "monthly", paymentProblem: null, canPayNow: false, ...over,
  };
}

type World = { status: any; bill?: any; invoices?: any[]; way?: any; calls: Array<[string, any]>; refuse?: Record<string, any>; cards: any[]; costs?: any };
let world: World;
function platform() {
  return vi.fn(async (url: string, init: RequestInit) => {
    const call = url.replace("https://platform.example/api/shop-billing/", "");
    const body = JSON.parse(String(init.body));
    world.calls.push([call, body]);
    const send = (code: number, b: unknown) => ({ ok: code < 300, status: code, json: async () => b }) as Response;
    if (world.refuse?.[call]) return send(403, { ok: false, ...world.refuse[call] });
    switch (call) {
      case "status": return send(200, { ok: true, billing: world.status, accountPage: PLAN.link, changesNeedTwoStep: !!world.refuse });
      case "payment-way": return send(200, { ok: true, view: world.way ?? { way: "monthly", title: "How you pay", lines: ["$39 a month."], button: { label: "Switch to pay as you sell", to: "payAsYouSell" }, note: "" } });
      case "change-plan":
        if (body.preview) return send(200, { ok: true, preview: { plan: body.plan, planName: "Shop", price: "$29.00", from: "both", adds: [], closes: ["stockroom"], immediate: true, closesAt: "2026-11-03T12:00:00Z", downloadUntil: "2027-02-01T12:00:00Z", prorate: false, prorated: null } });
        world.status = { ...world.status, plan: body.plan, planName: "Shop", price: "$29.00" };
        return send(200, { ok: true, plan: body.plan, changed: true });
      case "cancel": world.status = { ...world.status, cancelAtPeriodEnd: true }; return send(200, { ok: true, cancelAtPeriodEnd: true });
      case "close": world.status = { ...world.status, cancelAtPeriodEnd: true }; return send(200, { ok: true, closed: false, closesAt: "2026-12-12T12:00:00Z" });
      case "keep-closing-apps": world.status = { ...world.status, appsClosing: null }; return send(200, { ok: true, plan: "both", changed: true });
      case "keep": world.status = { ...world.status, cancelAtPeriodEnd: false }; return send(200, { ok: true, cancelAtPeriodEnd: false });
      case "payment-methods": return send(200, { ok: true, cards: world.cards });
      case "payment-methods/backup": world.cards = world.cards.map((c) => ({ ...c, backup: c.id === body.cardId })); return send(200, { ok: true, changed: true });
      case "bills/send": return send(200, { ok: true, sent: body.invoiceIds.length, to: body.email });
      case "pause": world.status = { ...world.status, access: "paused", pauseOffer: undefined, seasonPause: { resumeAt: "2027-02-24T12:00:00Z", price: "$1.00", message: body.message ?? "" } }; return send(200, { ok: true });
      case "payment-methods/primary": world.cards = world.cards.map((c) => ({ ...c, primary: c.id === body.cardId })); return send(200, { ok: true, changed: true });
      case "upcoming": return send(200, { ok: true, bill: world.bill ?? { date: "2026-11-17T12:00:00Z", lines: [{ words: "Shop and stockroom", amount: "$39.00" }], subtotal: "$39.00", discount: "$9.75", tax: "$3.80", total: "$33.05" } });
      case "invoices":
        if (world.invoices) return send(200, { ok: true, invoices: world.invoices, more: false, after: null });
        if (body.after === "in_1") return send(200, { ok: true, invoices: [{ id: "in_0", number: "COL-0000", date: "2026-09-17T12:00:00Z", amount: "$33.05", tax: "", status: "paid", pdfUrl: "https://pay.stripe.example/in_0.pdf", pageUrl: null }], more: false, after: null });
        return send(200, { ok: true, invoices: [{ id: "in_1", number: "COL-0001", date: "2026-10-17T12:00:00Z", covers: { from: "2026-10-17T16:00:00Z", to: "2026-11-17T16:00:00Z" }, amount: "$33.05", tax: "$3.80", status: "paid", pdfUrl: "https://pay.stripe.example/in_1.pdf", pageUrl: null }], more: true, after: "in_1" });
      case "details": return send(200, { ok: true, details: { name: "Moth Press", email: "owner@example.com", address: null, taxNumber: "", taxLabel: "", plusTax: true } });
      case "details/save": return send(200, { ok: true, saved: true });
      case "email-language": world.status = { ...world.status, emailLanguage: { choice: body.language, sends: body.language === "auto" ? "en" : body.language } }; return send(200, { ok: true, changed: true });
      case "download": return send(200, { ok: true, emailedTo: "owner@example.com", expiresAt: "2026-11-10T12:00:00Z" });
      case "cost-alert": return send(200, { ok: true, changed: true });
      case "costs": return world.costs ? send(200, { ok: true, costs: world.costs }) : send(404, { ok: false, message: "There's nothing here." });
      case "pay-now": world.status = { ...world.status, status: "active", paymentProblem: null, canPayNow: false }; return send(200, { ok: true, paid: true });
      default: return send(404, { ok: false, message: "There's nothing here." });
    }
  });
}

let root: Root | null = null;
beforeEach(() => {
  world = { status: status(), calls: [], cards: [{ id: "pm_1", words: "Visa ending 4242", brand: "visa", last4: "4242", expMonth: 12, expYear: 2030, primary: true, expired: false }, { id: "pm_2", words: "Mastercard ending 4444", brand: "mastercard", last4: "4444", expMonth: 1, expYear: 2031, primary: false, expired: false }] };
  vi.stubGlobal("fetch", platform());
});
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ""; vi.unstubAllGlobals(); });
const flush = async () => { for (let i = 0; i < 10; i++) await act(async () => { await Promise.resolve(); }); };
const text = () => document.body.textContent || "";
const button = (label: string) => [...document.querySelectorAll("button")].find((b) => b.textContent?.trim() === label) as HTMLButtonElement;
const tile = (id: string) => document.querySelector(`[data-pb="${id}"]`)?.textContent ?? "";
const click = async (el: Element) => { await act(async () => { (el as HTMLElement).click(); }); await flush(); };
/** Cancelling lives on Settings › Billing › Close your shop now; the Plan page points there. */
const ClosePage = ({ plan }: { plan: any }) => h(CloseShopCard, { plan });
const mount = async (Shown: typeof Page) => {
  const host = document.createElement("div"); document.body.append(host);
  root = createRoot(host);
  act(() => root!.render(h(ToastProvider, null, h(Shown, { plan: PLAN as any }))));
  await flush();
};
const type = async (label: string, value: string) => {
  const found = [...document.querySelectorAll("label")].find((l) => l.textContent?.trim() === label)!;
  const input = document.getElementById(found.htmlFor) as HTMLInputElement;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
};

describe("the plan", () => {
  it("shows the plan with its price, the trial and the card", async () => {
    world.way = null;
    await mount(Page);
    const plan = document.querySelector('[data-row="plan"]')!;
    expect(plan.textContent).toContain("Website and stockroom");
    expect(plan.textContent).toContain("$39.00a month");
    expect(tile("next-bill")).toContain("14 days left");
    expect(tile("card")).toContain("Visa ending 4242");
    expect(document.querySelector("[data-plan-option]")).toBeNull();
  });

  it("offers another way to pay only when the control room lets shops choose", async () => {
    await mount(Page);
    expect(button("Switch to pay as you sell")).toBeDefined();
    act(() => root?.unmount()); root = null; document.body.innerHTML = "";
    world.way = { way: "monthly", title: "How you pay", lines: ["You pay $39 a month."], button: null, note: "" };
    await mount(Page);
    expect(text()).toContain("What you're paying for");
    expect(text()).not.toContain("How you pay");
  });

  it("a shop still on an older plan can get the website and stockroom now, through the usual preview", async () => {
    world.status = status({ plan: "shop", planName: "Shop" });
    await mount(Page);
    await click(button("Get the website and stockroom"));
    expect(world.calls.filter(([c]) => c === "change-plan").map(([, b]) => [b.plan, b.preview ?? false])).toEqual([["both", true]]);
  });

  it("points to Settings › Close shop instead of cancelling here", async () => {
    await mount(Page);
    expect(document.querySelector('a[href="#settings/close"]')?.textContent).toBe("Close your shop");
    act(() => root?.unmount()); root = null; document.body.innerHTML = "";
    world.status = status({ status: "active", pauseOffer: { months: [1, 2, 3], price: "$1.00", less: "$4.00" } });
    await mount(Page);
    expect(document.querySelector('a[href="#settings/close"]')?.textContent).toBe("Close it");
    expect(button("Cancel plan")).toBeUndefined();
  });

  it("closes from Close your shop with a plain yes, then keeps the shop open", async () => {
    world.status = status({ status: "active", access: "open", currentPeriodEnd: "2026-12-12T12:00:00Z" });
    await mount(ClosePage);
    await click(button("Close shop"));
    expect(document.querySelector(".rp-dialog select")).toBeNull();
    const yes = [...document.querySelectorAll(".rp-dialog button")].find((b) => b.textContent?.trim() === "Yes, close my shop")!;
    await click(yes);
    expect(world.calls.some(([c]) => c === "close")).toBe(true);
  });

  it("a closed app's records can be downloaded from the Plan page while they're kept, never once deleted", async () => {
    const later = new Date(Date.now() + 30 * 86_400_000).toISOString();
    world.status = status({ plan: "shop", planName: "Shop", closedApps: { stockroom: { closedAt: "2026-10-01T12:00:00Z", downloadUntil: later }, shop: { closedAt: "2026-01-01T12:00:00Z", downloadUntil: later } } });
    await mount(Page);
    expect(text()).toContain("The stockroom is closed.You can download everything in it until");
    expect(text()).not.toContain("The website is closed");
    await click(button("Download all your data"));
    expect(world.calls.some(([c]) => c === "download")).toBe(true);
    expect(text()).toContain("will email the link to owner@example.com");
    expect(button("Download all your data")).toBeUndefined();
  });

  it("a closed app can be added back from the Plan page, through the usual preview for the plan that has it", async () => {
    const later = new Date(Date.now() + 30 * 86_400_000).toISOString();
    world.status = status({ plan: "shop", planName: "Shop", closedApps: { stockroom: { closedAt: "2026-10-01T12:00:00Z", downloadUntil: later } } });
    await mount(Page);
    await click(button("Add the stockroom back"));
    expect(world.calls.find(([c]) => c === "change-plan")![1]).toMatchObject({ plan: "both", preview: true });
    expect(document.querySelector(".rp-dialog")).not.toBeNull();
  });

  it("the language of the platform's emails can be chosen, and says what Automatic comes to", async () => {
    world.status = status({ emailLanguage: { choice: "auto", sends: "fr+en" } });
    await mount(Page);
    expect(text()).toContain("your billing address is in Quebec, so our emails come in French with the English below");
    await click(document.querySelector('[aria-label="Edit what\'s on your bills"]')!);
    await click([...document.querySelectorAll(".rp-dialog .rp-pop-chip")].find((b) => b.querySelector('[lang="fr"]'))!);
    await click(button("Save"));
    expect(world.calls.find(([c]) => c === "email-language")![1]).toMatchObject({ language: "fr" });
    expect(text()).toContain("Our emails to you and your team come in French.");
  });

  it("paying as you sell, with Stripe's plan ended on purpose: the shop is open and can be closed, with no Keep my shop open", async () => {
    world.status = status({ plan: "shop", status: "canceled", access: "open", paymentWay: "payAsYouSell", cancelAtPeriodEnd: false, cancelEndsAt: "2026-12-11T12:00:00Z" });
    await mount(ClosePage);
    expect(button("Close shop")).toBeDefined();
    expect(button("Keep my shop open")).toBeUndefined();
  });

  it("no Add back once the plan has ended", async () => {
    const later = new Date(Date.now() + 30 * 86_400_000).toISOString();
    world.status = status({ plan: "shop", status: "canceled", access: "closed", closedApps: { stockroom: { closedAt: "2026-10-01T12:00:00Z", downloadUntil: later } } });
    await mount(Page);
    expect(button("Download all your data")).toBeDefined();
    expect(button("Add the stockroom back")).toBeUndefined();
  });

  it("no download line once the records are deleted or the last day has passed", async () => {
    world.status = status({ plan: "shop", closedApps: { stockroom: { closedAt: "2026-01-01T12:00:00Z", downloadUntil: "2026-04-01T12:00:00Z" }, shop: { closedAt: "2026-10-01T12:00:00Z", downloadUntil: new Date(Date.now() + 30 * 86_400_000).toISOString(), deletedAt: "2026-10-02T12:00:00Z" } } });
    await mount(Page);
    expect(button("Download all your data")).toBeUndefined();
  });

  it("an app that's closing can be kept with one click", async () => {
    world.status = status({ appsClosing: { apps: ["stockroom"], at: "2026-11-30T12:00:00Z", downloadUntil: "2027-02-28T12:00:00Z" } });
    await mount(Page);
    expect(text()).toContain("The stockroom closes on");
    await click(button("Keep the stockroom"));
    expect(world.calls.some(([c]) => c === "keep-closing-apps")).toBe(true);
    expect(button("Keep the stockroom")).toBeUndefined();
  });

  it("a paid plan's change is sent to the account page to finish with two-step sign-in", async () => {
    world.refuse = { "change-plan": { message: "Your plan is paid, so this change needs your two-step sign-in. Finish it on your account page.", twoStep: true, accountPage: PLAN.link } };
    await mount(Page);
    expect(document.querySelector("[data-two-step-note]")).not.toBeNull();
    world.status = status({ plan: "shop", planName: "Shop" });
    act(() => root?.unmount()); root = null; document.body.innerHTML = "";
    await mount(Page);
    await click(button("Get the website and stockroom"));
    const link = [...document.querySelectorAll("a")].find((a) => a.textContent?.includes("Or use your account page")) as HTMLAnchorElement;
    expect(link.href).toBe(PLAN.link);
  });
});

describe("bills, cards and costs", () => {
  it("before anything is measured: last month's cost shows, and the amount to be told about saves", async () => {
    world.status = status({ price: "$5.00", usage: { fee: "$5.00", lastMonth: { month: "2026-10", monthWords: "October 2026", cents: 253, text: "$2.53" }, alert: { cents: 2500, text: "$25.00" } } });
    await mount(Page);
    expect(tile("costs")).toContain("$2.53 for October 2026");
    await click(button("$50"));
    expect(world.calls.filter(([c]) => c === "cost-alert").map(([, b]) => b.cents)).toEqual([5000]);
    await click(button("Another amount"));
    await type("Amount", "abc");
    expect(text()).toContain("Type an amount, like 25 or 25.50");
    expect(button("Save amount").disabled).toBe(true);
    await type("Amount", "40");
    await click(button("Save amount"));
    await click(button("Never"));
    expect(world.calls.filter(([c]) => c === "cost-alert").map(([, b]) => b.cents)).toEqual([5000, 4000, 0]);
  });

  it("the running-cost tracker: so far, the month-end estimate, the bill, where it goes and the months before", async () => {
    const $ = (cents: number) => ({ cents, text: `$${(cents / 100).toFixed(2)}` });
    world.status = status({ price: "$5.00", usage: { fee: "$5.00", lastMonth: { month: "2026-10", monthWords: "October 2026", cents: 268, text: "$2.68" }, alert: { cents: 2500, text: "$25.00" } } });
    world.costs = {
      month: "2026-11", monthWords: "November 2026", monthName: "November", day: 14, days: 30, measured: true, currency: "CAD", plusTax: true, updatedAt: "2026-11-14T06:00:00Z",
      soFar: $(150), monthEnd: $(321),
      groups: [{ id: "visitors", words: "Visitors", used: "5.6 GB of pages and photos shown", ...$(116) }, { id: "emails", words: "Emails", used: "236 emails sent", ...$(34) }, { id: "records", words: "Shop records", used: "About 142,000 looks and saves", ...$(9) }, { id: "storage", words: "Photos and files", used: "", ...$(0) }],
      estimate: { fee: $(500), running: $(321), beforeTax: $(821), freeTrial: false },
      trend: [{ month: "2026-09", words: "Sep", now: false, cents: null, text: "" }, { month: "2026-10", words: "Oct", now: false, ...$(268) }, { month: "2026-11", words: "Nov", now: true, ...$(321) }],
      lastMonth: { month: "2026-10", monthWords: "October 2026", ...$(268) }, average: $(268), change: 20,
      alert: { ...$(2500), on: true, watched: $(821), passing: false, used: 0.28, sent: false },
    };
    await mount(Page);
    const card = document.querySelector('[data-pb="costs"]')!;
    expect(card.textContent).toContain("November so far $1.50, at cost");
    expect(card.textContent).toContain("Heading for $3.21 by the end of November, 20% more than October. Usually $2.68.");
    expect([...card.querySelectorAll(".pb-groups li")].map((li) => li.textContent)).toEqual(["Visitors5.6 GB of pages and photos shown$1.16", "Emails236 emails sent$0.34", "Shop recordsAbout 142,000 looks and saves$0.09", "Photos and filesNothing yet$0.00"]);
    // A month before the first bill isn't drawn; this month is marked as the estimate.
    expect([...card.querySelectorAll(".pb-months li")].map((li) => li.textContent)).toEqual(["$2.68Oct", "$3.21Nov (estimate)"]);
    expect(card.textContent).toContain("On track: about $8.21 before tax, under your $25.00.");
    expect(card.textContent).not.toMatch(/database|egress|invocation/i);
  });

  it("without pay what you use there is no running-cost tile", async () => {
    await mount(Page);
    expect(document.querySelector('[data-pb="costs"]')).toBeNull();
  });

  it("shows the next bill with a discount and tax, and past bills", async () => {
    await mount(Page);
    expect(tile("next-bill")).toContain("$33.05");
    await click(button("See what's in it"));
    expect(document.querySelector(".rp-dialog")!.textContent).toContain("$9.75 off");
    const pdf = [...document.querySelectorAll("a")].find((a) => a.textContent === "Download PDF") as HTMLAnchorElement;
    expect(pdf.href).toBe("https://pay.stripe.example/in_1.pdf");
    expect(tile("bills")).toContain("17 Oct – 17 Nov 2026");
  });

  it("older bills come a page at a time, each with its own PDF, and the button goes once there are no more", async () => {
    await mount(Page);
    await click(button("Show older bills"));
    expect(world.calls.filter(([c]) => c === "invoices").map(([, b]) => b.after ?? null)).toEqual([null, "in_1"]);
    const pdfs = [...document.querySelectorAll("a")].filter((a) => a.textContent === "Download PDF").map((a) => (a as HTMLAnchorElement).href);
    expect(pdfs).toEqual(["https://pay.stripe.example/in_1.pdf", "https://pay.stripe.example/in_0.pdf"]);
    expect(button("Show older bills")).toBeUndefined();
  });

  it("shows four bills first, and says why each one changed", async () => {
    world.invoices = [868, 826, 826, 788, 725, 565].map((n, i) => ({ id: `in_${i}`, number: `COL-${i}`, date: `2026-${String(11 - i).padStart(2, "0")}-12T12:00:00Z`, amount: `$${(n / 100).toFixed(2)}`, tax: "", status: i ? "paid" : "open", pdfUrl: null, pageUrl: null, totalCents: n, taxCents: 0 }));
    await mount(Page);
    const rows = () => [...document.querySelectorAll('[data-row="bill"]')].map((r) => r.textContent);
    expect(rows()).toHaveLength(4);
    expect(rows()[0]).toContain("Up $0.42.");
    expect(rows()[1]).toContain("The same as the one before.");
    await click(button("Show older bills"));
    expect(rows()).toHaveLength(6);
    expect(rows()[5]).toContain("Your first bill.");
  });

  it("sends the bills ticked to a bookkeeper", async () => {
    await mount(Page);
    await click(button("Send to my bookkeeper"));
    await type("Their email", "books@example.com");
    await click(button("Send"));
    expect(world.calls.find(([c]) => c === "bills/send")![1]).toMatchObject({ email: "books@example.com", invoiceIds: ["in_1"] });
  });

  it("a part that couldn't be read says so with Try again, instead of looking empty", async () => {
    world.refuse = { "payment-methods": { message: "We couldn't reach billing." } };
    await mount(Page);
    expect(text()).toContain("Cards not loaded");
    expect(text()).not.toContain("No card yet");
    world.refuse = {};
    await click(button("Try again"));
    await click(button("Change card"));
    expect(text()).toContain("Mastercard ending 4444");
  });

  it("a card running out soon asks for a new one", async () => {
    world.status = status({ cardRunsOut: { ends: "2026-11-30T23:59:59Z", expired: false } });
    await mount(Page);
    expect(document.querySelector("[data-card-runs-out]")?.textContent).toContain("Visa ending 4242 runs out on");
    world.status = status({ cardRunsOut: { ends: "2026-10-31T23:59:59Z", expired: true } });
    act(() => root!.unmount());
    await mount(Page);
    expect(text()).toContain("Your Visa ending 4242 has run out.");
  });

  it("pays with another card, or keeps it as the backup", async () => {
    await mount(Page);
    await click(button("Change card"));
    const pick = async (label: string) => {
      const menu = document.querySelector('[aria-label="Change Mastercard ending 4444"]')!;
      await act(async () => { menu.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, button: 0 })); }); await flush();
      const item = [...document.querySelectorAll('[role="menuitem"]')].find((i) => i.textContent === label) ?? null;
      if (!item) await click(menu);
      await click([...document.querySelectorAll('[role="menuitem"], [role="menu"] button')].find((i) => i.textContent === label)!);
    };
    await pick("Make it the backup");
    expect(world.calls.find(([c]) => c === "payment-methods/backup")![1].cardId).toBe("pm_2");
    expect(tile("card")).toContain("Mastercard ending 4444 is your backup.");
    await pick("Pay with this one");
    expect(world.calls.find(([c]) => c === "payment-methods/primary")![1].cardId).toBe("pm_2");
  });

  it("after a decline: the problem, then Pay now clears it", async () => {
    world.status = status({ status: "past_due", paymentProblem: { kind: "declined", at: "2026-11-03T00:00:00Z", amount: "$33.05", nextTry: "2026-11-06T00:00:00Z", pageUrl: null }, canPayNow: true });
    await mount(Page);
    expect(text()).toContain("We couldn't take your $33.05 payment.");
    await click(button("Pay now"));
    expect(world.calls.some(([c]) => c === "pay-now")).toBe(true);
    expect(text()).not.toContain("We couldn't take your");
  });

  it("the bank asking to confirm links to the payment page instead of Pay now", async () => {
    world.status = status({ status: "past_due", paymentProblem: { kind: "confirm", at: "x", amount: "$33.05", nextTry: null, pageUrl: "https://invoice.stripe.example/in_2" }, canPayNow: true });
    await mount(Page);
    const link = [...document.querySelectorAll("a")].find((a) => a.textContent === "Confirm the payment") as HTMLAnchorElement;
    expect(link.href).toBe("https://invoice.stripe.example/in_2");
    expect(button("Pay now")).toBeUndefined();
  });

  it("saves billing details with the tax number", async () => {
    await mount(Page);
    await click(document.querySelector('[aria-label="Edit what\'s on your bills"]')!);
    await type("GST/HST or QST number (optional)", "123456789 RT 0001");
    await click(button("Save"));
    const saved = world.calls.find(([c]) => c === "details/save")![1];
    expect(saved).toMatchObject({ name: "Moth Press", email: "owner@example.com", taxNumber: "123456789 RT 0001", address: null });
    expect(document.querySelector(".rp-dialog")).toBeNull();
  });

  it("a break starts first, then the checked email goes; one that can't go is offered again", async () => {
    world.status = status({ status: "active", pauseOffer: { months: [1, 2, 3], price: "$1.00", less: "$4.00" } });
    const sent: any[] = [];
    let works = false;
    vi.spyOn(adminApi, "newsletterAdmin").mockImplementation((async (op: string, body: any) => {
      if (op === "audience") return { audience: 12 };
      sent.push([op, body.subject, body.to, world.calls.some(([c]) => c === "pause")]);
      if (!works) throw new Error("Another newsletter is still going out.");
      return { ok: true };
    }) as any);
    await mount(Page);
    await click(button("Pause my shop"));
    const inside = (label: string) => [...document.querySelectorAll(".rp-dialog button")].find((b) => b.textContent?.trim() === label)!;
    await click(document.querySelector('.rp-dialog [aria-label="Tell your subscribers"], .rp-dialog .pb-switch input, .rp-dialog .pb-switch [role="switch"]')!);
    await click(inside("Check the email"));
    expect(world.calls.some(([c]) => c === "pause")).toBe(false);
    await click(inside("Pause and send"));
    expect(sent).toEqual([["send", expect.stringMatching(/^We're back on /), "list", true]]);
    expect(text()).toContain("On a break until");
    expect(text()).toContain("Your email to subscribers hasn't gone.");
    works = true;
    await click(button("Send it"));
    expect(sent).toHaveLength(2);
    expect(text()).not.toContain("hasn't gone");
  });
});
