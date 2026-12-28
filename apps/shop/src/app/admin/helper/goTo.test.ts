import { describe, expect, it } from "vitest";
import { GUIDES } from "../guides/guides";
import { NAV, adminMenu, sidebarItems } from "../riso/nav";
import { SUB_TABS } from "../adminRoute";
import { directions, pageNamed, pagesFor, pagesIn, pointAt, SPOTS, thingAsked, thingFound, whereToDo, type Around } from "./goTo";

const all = pagesIn(sidebarItems(NAV, adminMenu(true, "both", undefined as never)), { combined: true, hidden: new Set(), w: (s) => s });
const around: Around = { pages: all, open: () => {} };
const open = (words: string, a = around) => directions(words, a)?.open;
const where = (words: string, a = around) => { const d = directions(words, a); expect(d?.open, words).toBeUndefined(); const n = d?.report.next?.[0]; return n && "open" in n ? n.open : undefined; };

describe("the way around", () => {
  it("opens the page they ask for", () => {
    for (const [words, place] of [["Take me to shipping", "settings/shipping"], ["go to my orders", "orders"], ["Can you open discounts please", "discounts"], ["bring me to the customers page", "customers"], ["open settings", "settings/general"], ["I want to see my products", "catalog"], ["take me home", undefined], ["take me to the home page", "overview"], ["open the till", "stockroom/pos"], ["go to payment settings", "settings/payments"], ["take me to dicsounts", "discounts"], ["show me my products", "catalog"], ["open link page", "linkPage"], ["ouvre ma page de liens", "linkPage"], ["emmène-moi aux commandes", "orders"]] as const) expect(open(words), words).toBe(place);
    expect(where("où sont mes rabais")).toBe("discounts");
  });
  it("says where something is, and points at it", () => {
    for (const [words, place] of [["Where do I change my logo?", "spot/look"], ["where is my phone number", "spot/phone"], ["I can't find the refund policy", "spot/policies"], ["where can I set my shipping prices", "spot/rates"], ["how do I get to paypal", "settings/payments"], ["where do I add a discount code", "add/discounts"], ["where are my colors", "spot/look"], ["where do I set up my domain name", "spot/web-address"]] as const) expect(where(words), words).toBe(place);
  });
  it("starts a guide, and never a wrong one", () => {
    expect(open("show me how to refund an order")).toBe("guide/refund");
    expect(open("show me around")).toBe("guide/look-around");
    expect(where("where do I count my stock")).toBe("guide/count");
  });
  it("leaves everything else alone", () => {
    for (const words of ["open my shop", "where is order 1042", "make a discount code", "take 10% off mugs", "how many orders today", "show me my best customers", "show me my latest order", "put the mug on sale", "get me to 100 sales", "change my phone number to 555 0100", "what should I do", "find products with no photos", "where are my customers from", "move to trash the old mug", "go to Canada shipping and raise it 10%"]) expect(directions(words, around), words).toBeNull();
  });
  it("asks which when it could be a few", () => {
    const d = directions("take me to reports", around);
    expect(d).not.toBeNull();
    const few = directions("take me to email", around);
    if (few && !few.open) expect(few.report.groups[0].rows.every((r) => r.open)).toBe(true);
  });
  it("says what is switched off, and where to switch it on", () => {
    const less: Around = { ...around, pages: all.filter((p) => p.id !== "events" && p.id !== "points"), off: ["events", "points"] };
    expect(where("take me to events", less)).toBe("spot/ways");
    expect(where("where are my points", less)).toBe("spot/extras");
    // Off in the control room: never named.
    expect(directions("take me to events", { ...less, off: [] })).toBeNull();
  });
  it("finds the place for a how-to with no article, and a page by its bare name", () => {
    expect(whereToDo("How do I change my phone number?", around)?.report.headline).toBe("Your phone number");
    expect(whereToDo("How do I change the price of the blue mug?", around)).toBeNull();
    expect(pageNamed("discounts", around)?.open).toBe("discounts");
    expect(pageNamed("discounts are not working for anyone", around)).toBeNull();
  });
  it("knows which of their own things is meant", () => {
    expect(thingAsked("open order 1042")).toEqual({ order: "1042" });
    expect(thingAsked("open order LMB-1042")).toEqual({ order: "lmb-1042" });
    expect(thingAsked("where is order 1042")).toBeNull();
    expect(thingAsked("open the blue mug")).toEqual({ name: "the blue mug", person: false });
    expect(thingAsked("take me to customer Ana Diaz")).toEqual({ name: "ana diaz", person: true });
    expect(thingAsked("make the blue mug cheaper")).toBeNull();
    expect(thingFound([{ place: "products/a", name: "Blue Mug" }], "In your products")?.open).toBe("products/a");
    expect(thingFound([{ place: "products/a", name: "Blue Mug" }, { place: "products/b", name: "Blue Mug, large" }], "")?.report.groups[0].rows).toHaveLength(2);
    expect(thingFound([], "")).toBeNull();
  });
  it("offers pages while typing", () => {
    expect(pagesFor("take me to ship", all)[0]).toBe("Take me to Shipping");
    expect(pagesFor("take me to ", all).length).toBeGreaterThan(3);
    expect(pagesFor("di", all)).toEqual([]);
    for (const text of pagesFor("open cust", all)) expect(open(text), text).toBeTruthy();
    // Every page offered opens that very page.
    for (const p of all) expect(open(`Take me to ${p.label}`), p.label).toBe(p.id);
  });
  it("only names places that are there", () => {
    const ids = new Set(all.map((p) => p.id));
    for (const [id, s] of Object.entries(SPOTS)) {
      if (!s.page.startsWith("studio/") && s.page !== "settings/designer") expect(ids.has(s.page), `${id}: ${s.page}`).toBe(true);
      if (s.sub) expect(SUB_TABS[s.page.replace("settings/", "")]?.some(([, tab]) => tab === s.sub), id).toBe(true);
      if (s.guide) expect(GUIDES.some((g) => g.id === s.guide), id).toBe(true);
      const way = directions(`take me to ${s.words[0]}`, around);
      expect(way?.open || way?.report.groups[0]?.rows.some((r) => r.open === `spot/${id}`), `${id}: ${s.words[0]}`).toBeTruthy();
    }
    expect(pointAt("spot/phone")?.stops[0].at?.[0]).toBe("@Phone");
    expect(pointAt("add/discounts")?.stops[0].press).toBe(true);
    expect(pointAt("orders")).toBeNull();
  });
});
