import { describe, expect, it } from "vitest";
import {
  addedSince, firstWeekIntro, firstWeekSteps, GROW_MAX, growSteps, guideGroups, neededLeft, nextStep, openBlockers, pageLabel,
  progressToSave, SELLING_TODAY, shippingStarterWords, showFirstWeek, showGrow, skipDoneKey, type FirstWeekFacts,
} from "./firstWeek";
import type { ReadinessItem } from "./launchReadiness";

const ok = (id: string): ReadinessItem => ({ id, label: "", detail: "", status: "ok", tab: id, action: "" });
const warn = (id: string): ReadinessItem => ({ ...ok(id), status: "warn" });
const block = (id: string): ReadinessItem => ({ ...ok(id), status: "block", label: `${id} blocks` });
const privateShop = { design: { showUnderConstruction: true } };
const openShop = { design: { showUnderConstruction: false } };
const none: FirstWeekFacts = { books: [], readiness: [], settings: privateShop, orders: [] };
const ids = (doc: any) => firstWeekSteps(doc, none).map(s => s.id);
const doneOf = (facts: FirstWeekFacts, doc = {}) => Object.fromEntries(firstWeekSteps(doc, facts).map(s => [s.id, s.done]));
const services = { sells: "services" };
const servicesFacts: FirstWeekFacts = { ...none, bookings: { services: [], settings: {} } as any };
const paidOrder = (status = "paid", extra: any = {}) => ({ id: `o${Math.random()}`, paymentStatus: "paid", status, total: 10, ...extra });

describe("one setup list: needed tasks, optional ones, then Open your shop (one setup path plan, 8 December 2026)", () => {
  it("a product shop gets five needed tasks, three optional ones and opening", () => {
    expect(guideGroups(firstWeekSteps({}, none)).map(g => [g.title, g.steps.map(s => s.id)])).toEqual([
      ["Get ready to sell", ["add-books", "payments", "shipping", "taxes", "policies"]],
      ["Optional", ["look", "address", "practice"]],
      ["Open your shop", ["open"]],
    ]);
  });
  it("a services shop gets services and booking hours, and no shipping or practice order", () => {
    expect(guideGroups(firstWeekSteps(services, servicesFacts)).map(g => g.steps.map(s => s.id))).toEqual([
      ["add-services", "payments", "hours", "taxes", "policies"], ["look", "address"], ["open"],
    ]);
  });
  it("a shop selling both gets both sets once, in the order of the side it leads with", () => {
    const ready = (leadSide: "products" | "services") =>
      firstWeekSteps({ sells: "services", sellsProducts: true, leadSide }, servicesFacts).filter(s => s.group === "ready").map(s => s.id);
    expect(ready("products")).toEqual(["add-books", "add-services", "payments", "shipping", "hours", "taxes", "policies"]);
    expect(ready("services")).toEqual(["add-services", "add-books", "payments", "hours", "shipping", "taxes", "policies"]);
    for (const lead of ["products", "services"] as const) expect(new Set(ready(lead)).size).toBe(ready(lead).length);
  });
  it("every check that stops Open your shop is a needed task before it", () => {
    // Ready to sell's blocks (launchReadiness.ts): products, shipping, payments or the card account, policies and the
    // mailing address (part of the policies task).
    const steps = firstWeekSteps({}, none);
    for (const step of ["add-books", "shipping", "payments", "policies"]) {
      expect(steps.find(s => s.id === step)).toMatchObject({ group: "ready" });
    }
    expect(firstWeekSteps({}, { ...none, readiness: [ok("policies"), block("mailing-address")] }).find(s => s.id === "policies")!.done).toBe(false);
    // Agreeing to Colophon's terms is part of the policies task too.
    const terms = firstWeekSteps({}, { ...none, readiness: [ok("policies"), ok("mailing-address"), block("colophon-terms")] }).find(s => s.id === "policies")!;
    expect(terms.done).toBe(false);
    // With only the terms left, the task opens the agreement instead of the details page.
    expect(terms).toMatchObject({ tab: "agree-terms", action: "Read and agree" });
    expect(terms.hash).toBeUndefined();
  });
  it("the first product task follows the answer: bring your shop, import the spreadsheet, or add one", () => {
    expect(ids({ sellingToday: "online" })[0]).toBe("bring-books");
    expect(ids({ sellingToday: "spreadsheet" })[0]).toBe("import-spreadsheet");
    expect(ids({ sellingToday: "fairs" })[0]).toBe("add-books");
    expect(ids({ sellingToday: "something-else" })).toEqual(ids({}));
    for (const answer of [...SELLING_TODAY, null]) expect(ids({ sellingToday: answer }).slice(1)).toEqual(ids({}).slice(1));
  });
  it("Gmail is never a step: platform email works from the start", () => {
    for (const answer of SELLING_TODAY) expect(firstWeekSteps({ sellingToday: answer }, none).map(s => `${s.title} ${s.why}`).join(" ")).not.toMatch(/gmail|app password/i);
  });
  it("the shipping task names the starter for the shop's country", () => {
    expect(shippingStarterWords("CA")).toContain("Canada, US");
    const why = (country: string) => firstWeekSteps({ country }, none).find(s => s.id === "shipping")!.why;
    expect(why("US")).toContain("United States, Canada");
    expect(why("GB")).toContain("blank profile");
  });
  it("Get paid speaks of the card company's own page, and of Square for a Square shop", () => {
    const step = (platform: "stripe" | "square" | null) => firstWeekSteps({}, { ...none, platform }).find(s => s.id === "payments")!;
    expect(step("stripe").title).toBe("Get paid");
    expect(step("stripe").why).toContain("own secure page");
    expect(step("square").why).toContain("Square");
  });
  it("buttons name the page the way this shop's menu does", () => {
    const menu = [{ label: "Online store", pages: ["design", "bookings"] }, { label: "Calendar", pages: ["calendar"] }];
    expect(pageLabel(menu, "bookings")).toBe("Online store");
    expect(pageLabel(menu, "nowhere")).toBe("");
    const orders = growSteps({}, { ...none, settings: openShop, pageName: t => (t === "orders" ? "Sales" : "") }).find(s => s.id === "first-order")!;
    expect(orders.action).toBe("Open Sales");
  });
});

describe("tasks tick themselves from the shop", () => {
  it("products, payments, shipping, taxes, policies, the website, the address, a practice order and opening", () => {
    const facts: FirstWeekFacts = {
      books: [{ id: "a", status: "draft" }],
      readiness: [ok("shipping"), ok("tax"), ok("card-account"), ok("policies")],
      orders: [{ isTest: true, paymentStatus: "refunded" }],
      settings: { design: { logoUrl: "https://x.example/logo.png", themeBase: { id: "press-zine" }, showUnderConstruction: true }, domain: { custom: "press.example" } },
      platform: "stripe",
    };
    expect(doneOf(facts)).toEqual({ "add-books": true, payments: true, shipping: true, taxes: true, policies: true, look: true, address: true, practice: true, open: false });
    expect(doneOf({ ...facts, settings: { ...facts.settings, design: { ...facts.settings.design, showUnderConstruction: false } } }).open).toBe(true);
  });
  it("nothing is done for a brand-new private shop, and a warning keeps a task open", () => {
    const done = doneOf({ ...none, readiness: [warn("shipping"), warn("tax"), warn("card-account"), block("policies")], platform: "stripe" });
    expect(Object.values(done).every(v => v === false)).toBe(true);
  });
  it("a website still a draft isn't yours yet: the task says to publish it", () => {
    const step = firstWeekSteps({ welcome: { theme: "press-zine", at: "now" } }, { ...none, settings: { design: { showUnderConstruction: true } } }).find(s => s.id === "look")!;
    expect(step.done).toBe(false);
    expect(step.why).toContain("Publish");
    // Published, but no logo or wordmark of the shop's own yet.
    expect(doneOf({ ...none, settings: { design: { themeBase: { id: "t" }, showUnderConstruction: true } } }).look).toBe(false);
  });
  it("a shop on its own keys counts payments from the payment checks", () => {
    expect(doneOf({ ...none, readiness: [ok("payments"), ok("stripe-secret")] }).payments).toBe(true);
    expect(doneOf({ ...none, readiness: [ok("payments"), warn("stripe-secret")] }).payments).toBe(false);
  });
  it("a paid practice order ticks the practice task; an unpaid one doesn't", () => {
    expect(doneOf({ ...none, orders: [{ isTest: true, paymentStatus: "pending" }] }).practice).toBe(false);
    expect(doneOf({ ...none, orders: [{ isTest: true, paymentStatus: "paid" }] }).practice).toBe(true);
  });
  it("booking hours count once there are times and Book a time is on", () => {
    const hours = (settings: any) => firstWeekSteps(services, { ...none, bookings: { services: [], settings } as any }).find(s => s.id === "hours")!.done;
    const week = { hours: [[], [{ from: "09:00", to: "17:00" }], [], [], [], [], []] };
    expect(hours({ ...week, live: false })).toBe(false);
    expect(hours({ ...week, live: true })).toBe(true);
    expect(hours({ live: true })).toBe(false);
  });
  it("only the web address and sales tax (not registered yet) can be ticked by hand; nothing else a sale needs", () => {
    const steps = firstWeekSteps({ done: { address: "t", taxes: "t", logo: "t", policies: "t", shipping: "t" } }, none);
    expect(steps.filter(s => s.done).map(s => s.id)).toEqual(["taxes", "address"]);
    expect(steps.filter(s => s.kind === "manual").map(s => [s.id, s.tickLabel])).toEqual([["taxes", "I don't collect tax yet"], ["address", "Keep the free address"]]);
  });
  it("tax rates set (or tax switched off) tick the tax task by themselves", () => {
    expect(firstWeekSteps({}, { ...none, readiness: [ok("tax")] }).find(s => s.id === "taxes")).toMatchObject({ kind: "auto", done: true });
  });
  it("only optional tasks can be skipped, and a skipped one counts as done", () => {
    const doc = { done: { [skipDoneKey("practice")]: "t", [skipDoneKey("shipping")]: "t" } };
    const steps = firstWeekSteps(doc, none);
    expect(steps.find(s => s.id === "practice")).toMatchObject({ optional: true, skipped: true, done: true });
    expect(steps.find(s => s.id === "shipping")).toMatchObject({ done: false });
    expect(steps.find(s => s.id === "shipping")!.skipped).toBeUndefined();
  });
  it("the policies and web address tasks open right at their card on General's Store details tab", () => {
    const steps = firstWeekSteps({}, none);
    expect(steps.find(s => s.id === "policies")).toMatchObject({ hash: "#settings/general/details", anchor: "gs-policies", action: "Check your details" });
    expect(steps.find(s => s.id === "address")).toMatchObject({ hash: "#settings/general/details", anchor: "gs-domain" });
  });
});

describe("the count, the next task and the top bar agree", () => {
  it("the count is the needed tasks left; optional ones never count", () => {
    const steps = firstWeekSteps({}, { ...none, books: [{ id: "a" }] });
    expect(neededLeft(steps)).toBe(4);
    expect(nextStep(steps)?.id).toBe("payments");
    expect(nextStep(steps.map(s => ({ ...s, done: s.id !== "address" })))?.id).toBe("address");
    expect(nextStep(steps.map(s => ({ ...s, done: true })))).toBeNull();
  });
  it("the website, the address and the practice order are optional", () => {
    expect(firstWeekSteps({}, none).filter(s => s.optional).map(s => s.id)).toEqual(["look", "address", "practice"]);
  });
});

describe("Open your shop runs Ready to sell first", () => {
  it("is blocked while a launch check blocks a sale, and free once none does", () => {
    expect(openBlockers([ok("shipping"), block("books"), warn("tax")]).map(i => i.id)).toEqual(["books"]);
    expect(openBlockers([ok("shipping"), warn("tax")])).toEqual([]);
    expect(openBlockers(null)).toEqual([]);
  });
});

describe("Grow your shop, once the shop is open", () => {
  const open: FirstWeekFacts = { ...none, settings: openShop };
  it("lists telling people, the first order, Google, the web address and more products, never more than five", () => {
    expect(growSteps({}, open).map(s => s.id)).toEqual(["tell", "first-order", "google", "address", "more"]);
    // A shop that moved here starts with the move; the web address waits so the list stays short.
    expect(growSteps({ sellingToday: "online" }, open).map(s => s.id)).toEqual(["switch", "tell", "first-order", "google", "more"]);
    expect(growSteps({ sellingToday: "online" }, open).length).toBeLessThanOrEqual(GROW_MAX);
    expect(growSteps(services, { ...open, bookings: { services: [], settings: {} } as any }).map(s => s.id)).toEqual(["tell", "google", "address", "more"]);
    expect(growSteps(services, { ...open, bookings: { services: [], settings: {} } as any }).find(s => s.id === "more")!.title).toBe("Add more services");
  });
  it("ticks itself: shared link, a real order sent, Google connected", () => {
    const steps = growSteps({ done: { tell: "t" } }, {
      ...open, settings: { ...openShop, google: { connected: true } },
      orders: [paidOrder("Shipped", { fulfillmentStatus: "shipped" })],
    });
    expect(steps.find(s => s.id === "tell")!.done).toBe(true);
    expect(steps.find(s => s.id === "google")!.done).toBe(true);
    // A practice order never counts as the first order.
    expect(growSteps({}, { ...open, orders: [{ isTest: true, paymentStatus: "paid", status: "Shipped" }] }).find(s => s.id === "first-order")!.done).toBe(false);
  });
  it("shows only while the shop is open, not put away, with a task left and fewer than five real orders", () => {
    const steps = growSteps({}, open);
    expect(showGrow({}, steps, open)).toBe(true);
    expect(showGrow(null, steps, open)).toBe(false);
    expect(showGrow({}, steps, none)).toBe(false);
    expect(showGrow({ done: { growHidden: "t" } }, steps, open)).toBe(false);
    expect(showGrow({}, steps.map(s => ({ ...s, done: true })), open)).toBe(false);
    expect(showGrow({}, steps, { ...open, orders: Array.from({ length: 5 }, () => paidOrder()) })).toBe(false);
  });
});

describe("progress for the trial emails (plan 6.10)", () => {
  it("is saved when it changes and not again when it is the same", () => {
    const steps = firstWeekSteps({}, none);
    const first = progressToSave({}, steps, "t1")!;
    expect(first.steps).toHaveLength(9);
    expect(first.done).toEqual([]);
    expect(progressToSave({ progress: first }, steps, "t2")).toBeNull();
    const later = firstWeekSteps({}, { ...none, books: [{ id: "a" }] });
    expect(progressToSave({ progress: first }, later, "t3")!.done).toEqual(["add-books"]);
  });
});

describe("showing the guide", () => {
  it("only with the document, until dismissed or every needed task is done", () => {
    const doc = { sellingToday: "starting" };
    expect(showFirstWeek(null, [])).toBe(false);
    expect(showFirstWeek(doc, firstWeekSteps(doc, none))).toBe(true);
    expect(showFirstWeek({ ...doc, hiddenAt: "now" }, firstWeekSteps(doc, none))).toBe(false);
    expect(showFirstWeek(doc, firstWeekSteps(doc, none).map(s => ({ ...s, done: true })))).toBe(false);
    expect(showFirstWeek(doc, firstWeekSteps(doc, none).map(s => ({ ...s, done: !s.optional })))).toBe(false);
  });
  it("tasks added since the progress was saved are new, and a dismissed guide comes back for a needed one", () => {
    const doc = { sellingToday: "starting" };
    const steps = firstWeekSteps(doc, none);
    const before = { steps: steps.map(s => s.id).filter(id => id !== "taxes" && id !== "policies" && id !== "practice"), done: [], at: "t" };
    expect(addedSince({ ...doc, progress: before }, steps)).toEqual(["taxes", "policies", "practice"]);
    expect(addedSince(doc, steps)).toEqual([]);
    const hidden = { ...doc, hiddenAt: "now" };
    expect(showFirstWeek(hidden, steps, ["taxes", "policies"])).toBe(true);
    expect(showFirstWeek(hidden, steps, ["practice"])).toBe(false);
  });
  it("the intro says the shop stays private, in a services shop's words too", () => {
    expect(firstWeekIntro({})).toContain("private");
    expect(firstWeekIntro(services)).toContain("bookings");
  });
});

describe("setup guide words for a shop that sells something other than books (plan 12.1)", () => {
  const all = (doc: any) => [...firstWeekSteps(doc, none), ...growSteps(doc, { ...none, settings: openShop })]
    .map(s => `${s.title} ${s.why} ${s.action ?? ""}`).join(" ") + " " + firstWeekIntro(doc);
  it("reads product, not book", () => {
    const text = all({ sellingToday: "fairs", publishes: "clothing" });
    expect(text).not.toMatch(/\bbooks?\b|\bauthors?\b/i);
    expect(text).toContain("product");
  });
  it("leaves a books shop, a skipped answer and an unknown answer as they are", () => {
    const books = all({ sellingToday: "fairs", publishes: "books" });
    expect(books).toMatch(/\bbook\b/);
    for (const publishes of [undefined, null, "zines", "mix", "mystery"]) expect(all({ sellingToday: "fairs", publishes })).toBe(books);
  });
});
