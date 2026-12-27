import { describe, expect, it } from "vitest";
import type { SetupTile } from "./setupCards";
import { payState, startHome, startLink } from "./startCards";
import { startWay } from "./startWay";
import { drawingFor } from "./startDrawing";
import { weekJobs, weekShows } from "./weekJobs";
import { fittingWebsite, untouchedPolicies } from "./startSetup";

const t = (id: SetupTile["id"], done: boolean, note = "", needed = true): SetupTile => ({ id, done, needed, title: id, note });
const at = (tiles: SetupTile[], more: Partial<Parameters<typeof startHome>[0]> = {}) =>
  startHome({ tiles, needs: tiles.filter((x) => x.needed && !x.done), pay: "no", styled: false, name: "Fern & Kiln", ...more });
const products = [t("website", true, "Homeware"), t("product", false, "A photo, a name and a price."), t("pay", false), t("delivery", true, "From $6.50", false), t("address", false, "", false)];
const services = [t("website", true, "Salon"), t("service", false), t("pay", false), t("hours", false), t("address", false, "", false)];

describe("the new Home's words", () => {
  it("asks where to start, with a card for each thing only the owner can do", () => {
    const home = at(products);
    expect(home.title).toBe("Where do you want to start?");
    expect(home.sub).toBe("Your shop is made and a website is on. To open, you need something to sell and a way to be paid.");
    expect(home.cards.map((c) => c.title)).toEqual(["Make the website yours", "Add a product", "Get paid"]);
    expect(home.rows).toEqual([]);
    expect(at(services).cards.map((c) => c.title)).toEqual(["Make the website yours", "Add a service", "Set when people can book", "Get paid"]);
    expect(at(services).sub).toContain("a service, your hours and a way to be paid");
  });
  it("a page left halfway says so by name, and what is done is one line", () => {
    const home = at([products[0], products[1], t("pay", true)], { drafts: { product: { name: "Speckled mug" } }, styled: true });
    expect(home.title).toBe("What do you want to do next?");
    expect(home.cards).toEqual([expect.objectContaining({ title: "Finish Speckled mug", note: "Half done, and kept for you", draft: true })]);
    expect(home.rows.map((r) => r.title)).toEqual(["You can take cards"]);
    expect(at(products, { drafts: { product: { name: "" } } }).cards[1].title).toBe("Finish your product");
  });
  it("says when only Stripe is left, promises an email only when there is one, and gives them something to do", () => {
    const tiles = [products[0], t("product", true, "Speckled mug, $32"), t("pay", false)];
    expect(at(tiles, { pay: "check", styled: true, mail: true })).toMatchObject({ title: "Just waiting for Stripe", lead: "waiting", cards: [], rows: [{ title: "Speckled mug, $32" }, { state: "waiting", note: expect.stringContaining("email") }] });
    expect(at(tiles, { pay: "check", styled: true }).rows[1].note).not.toContain("email");
    // Something else is still missing: Home stays on the cards.
    expect(at(products, { pay: "check" }).lead).toBe("cards");
  });
  it("is ready once nothing stops it, and keeps the card for payouts left halfway", () => {
    const tiles = [products[0], t("product", true, "Speckled mug, $32"), t("pay", false)];
    const home = startHome({ tiles, needs: [], pay: "half", styled: true, name: "" });
    expect(home).toMatchObject({ title: "Your shop is ready to open", sub: "Until then, only you can see it.", lead: "ready" });
    expect(home.cards.map((c) => c.title)).toEqual(["Finish getting paid"]);
  });
  it("a shop that moved in has one line for the rest", () => {
    const home = at([products[0], t("product", true, "42 in your shop"), t("pay", false)], { moved: 42, movedDone: 1 });
    expect(home.rows.map((r) => r.title)).toEqual(["42 products came over", "The rest of your old shop"]);
    expect(at([products[0], t("product", true, "42 in your shop"), t("pay", false)], { moved: 42, movedDone: 3 }).rows[1].note).toBe("3 of 5 parts are here");
  });
  it("a shop doing both is asked for its hours once it has something to book", () => {
    const both = [t("website", true), t("product", false), t("service", false, "", false), t("pay", false), t("hours", false, "", false)];
    expect(at(both).cards.map((c) => c.id)).toEqual(["yours", "product", "service", "pay"]);
    expect(at(both.map((x) => (x.id === "service" ? { ...x, done: true, note: "Cut, $65" } : x))).cards.map((c) => c.id)).toEqual(["yours", "product", "hours", "pay"]);
    // Ready to open without them, but the service can't be booked until they are set.
    const able = both.map((x) => (x.id === "hours" ? x : { ...x, done: true, note: x.note || "Cut, $65" }));
    expect(startHome({ tiles: able, needs: [], pay: "yes", styled: true, name: "Fern" })).toMatchObject({ lead: "ready", cards: [{ id: "hours" }] });
  });
});

describe("products picked while signing up", () => {
  it("are the first thing to bring in, before adding one by hand", () => {
    expect(at(products, { waiting: 10 }).cards[1]).toMatchObject({ id: "product", title: "Bring in your 10 products", note: "The ones you picked from your old shop" });
    expect(at(products, { waiting: 0 }).cards[1].title).toBe("Bring in your products");
    expect(at(products).cards[1].title).toBe("Add a product");
  });
});

describe("where the money stands", () => {
  const half = { provider: "stripe" as const, detailsSubmitted: false, needs: [{ words: "your bank details", pastDue: false }] };
  it("tells never started, left halfway, being checked and ready apart", () => {
    expect(payState(null)).toBe("no");
    expect(payState(half)).toBe("no");
    expect(payState(half, true)).toBe("half");
    expect(payState({ provider: "stripe", detailsSubmitted: true, needs: [] })).toBe("check");
    expect(payState({ provider: "stripe", detailsSubmitted: true, pastDue: true, needs: [] })).toBe("half");
    expect(payState({ provider: "stripe", detailsSubmitted: true, chargesEnabled: true, payoutsEnabled: true })).toBe("yes");
  });
});

describe("the small rules", () => {
  it("a setup email's link opens only a page it names", () => {
    expect(startLink("#overview/start/product")).toBe("product");
    for (const bad of ["", "#overview", "#overview/start/", "#overview/start/billing", "#overview/start/product/x"]) expect(startLink(bad)).toBeNull();
  });
  it("nothing is new until the switches say so, and no part comes without the main one", () => {
    expect(startWay(null)).toBeNull();
    expect(startWay([])).toMatchObject({ on: false, site: false });
    expect(startWay(["startsite"])).toMatchObject({ on: false, site: false });
    expect(startWay(["newstart", "drawings"])).toEqual({ on: true, site: false, drawings: true, week: false, mail: false });
  });
  it("the same name always gets the same drawing", () => {
    expect(drawingFor("Speckled mug")).toEqual(drawingFor(" speckled MUG "));
    expect(new Set(["a", "b", "c", "d", "e"].map((n) => JSON.stringify(drawingFor(n)))).size).toBeGreaterThan(1);
  });
});

describe("the first week", () => {
  const doc: any = { plan: "both", publishes: "other", offer: { at: "x" }, finalCheck: { at: "2026-12-20T00:00:00Z", opened: true }, done: {} };
  const open = { design: {} }, now = Date.parse("2026-12-22T00:00:00Z");
  const jobs = (d = doc, facts: any = {}) => weekJobs(d, { books: [], settings: open, ...facts }, "fern.example/links");
  it("leads with four jobs for two weeks, then steps aside", () => {
    expect(jobs().map((j) => j.state)).toEqual(["todo", "todo", "todo", "todo"]);
    expect(weekShows(doc, open, jobs(), now)).toBe(true);
    expect(weekShows(doc, open, jobs(), now + 14 * 86_400_000)).toBe(false);
    expect(weekShows({ ...doc, finalCheck: undefined }, open, jobs(), now)).toBe(false);
    expect(weekShows(doc, { design: { showUnderConstruction: true } }, jobs(), now)).toBe(false);
  });
  it("ticks itself where the shop can tell, and is over once every job is done or skipped", () => {
    const books = [1, 2, 3, 4].map((id) => ({ id, status: "published" }));
    const done = jobs({ ...doc, done: { tell: "x", "skip-week-bio": "x" } }, { books, settings: { ...open, google: { connected: true } } });
    expect(done.map((j) => j.state)).toEqual(["done", "skipped", "done", "done"]);
    expect(weekShows(doc, open, done, now)).toBe(false);
  });
});

describe("what is put on without asking", () => {
  const doc: any = { plan: "both", publishes: "other", sells: "other", country: "CA", productGroups: ["home"], offer: { at: "x" } };
  it("the website saved at sign-up wins, else one made for what they sell", () => {
    expect(fittingWebsite(doc, { look: "juniper-slow-season" } as any)?.theme).toBe("juniper-slow-season");
    const own = fittingWebsite(doc, null);
    expect(own?.theme).toBeTruthy();
    expect(own?.style).toBeTruthy();
    expect(fittingWebsite({ ...doc, publishes: "hair", sells: "hair", productGroups: [] }, null)?.theme).toBe("starter-salon");
  });
  it("only a policy nobody has touched is written again once there is an address", async () => {
    const { starterFacts, starterPolicy } = await import("../starterPolicies");
    const known = { name: "Fern & Kiln", email: "hi@fern.example" }, base = { info: known, location: { country: "Canada" }, design: { copy: { seoReturnDays: "30" } } };
    const facts = starterFacts(base, "other", "Stripe");
    const settings = { ...base, policies: { shipping: starterPolicy("shipping", facts), returns: "My own words", privacy: starterPolicy("privacy", facts), terms: starterPolicy("terms", facts) } };
    expect(untouchedPolicies(settings, doc, known)).toEqual(["shipping", "privacy", "terms"]);
    // The address was typed in Settings before opening: the wording from before it is still written again.
    const placed = { ...settings, location: { country: "Canada", state: "ON", city: "Guelph", street: "18 Water Street" } };
    expect(untouchedPolicies(placed, doc, known)).toEqual(["shipping", "privacy", "terms"]);
    // Wording that already has the address is left alone.
    const withIt = starterFacts(placed, "other", "Stripe");
    expect(untouchedPolicies({ ...placed, policies: { ...placed.policies, shipping: starterPolicy("shipping", withIt), privacy: starterPolicy("privacy", withIt), terms: starterPolicy("terms", withIt) } }, doc, known)).toEqual([]);
  });
});
