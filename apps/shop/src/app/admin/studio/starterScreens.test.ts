import { describe, expect, it } from "vitest";
import { STARTER_SCREENS, FULLY_CHECKED_STARTERS, screensFor } from "./starterScreens";
import { DEFAULT_COPY } from "../../features/site/storeCopy";
import { THEME_LIBRARY } from "./themeLibrary";
import { readFileSync } from "node:fs";

// Every region id the storefront can carry (regionProps ids live in storefrontRegions.ts).
const regionsSource = readFileSync(new URL("../../features/site/storefrontRegions.ts", import.meta.url), "utf8");

const targets = (s: (typeof STARTER_SCREENS)[number]) => [
  s.shows,
  ...s.steps.flatMap((step) => ("click" in step ? [step.click] : "hover" in step ? [step.hover] : "fill" in step ? [step.fill] : [])),
];

describe("the starter screen list", () => {
  it("names each screen once", () => {
    const ids = STARTER_SCREENS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("gives every screen a way to reach it, or the plan part that will", () => {
    for (const s of STARTER_SCREENS) {
      if (s.pending) expect(s.pending, s.id).toMatch(/^part \d+: \S/);
      else expect(s.steps.length, s.id).toBeGreaterThan(0);
    }
  });

  it("only names words from Text & labels and real storefront regions", () => {
    for (const s of STARTER_SCREENS) for (const t of targets(s)) {
      if ("label" in t) expect(DEFAULT_COPY[t.label], `${s.id}: ${t.label}`).toBeTruthy();
      if ("region" in t) expect(regionsSource, `${s.id}: ${t.region}`).toContain(`"${t.region}"`);
    }
  });

  it("keeps the screens a shopper reaches on every website", () => {
    for (const id of ["home", "search", "search-empty", "missing", "footer", "about", "contact", "account", "track", "cookies"]) {
      expect(STARTER_SCREENS.find((s) => s.id === id), id).toBeTruthy();
    }
    expect(screensFor("products", "desktop").map((s) => s.id)).toEqual(expect.arrayContaining(["shop", "product", "bag", "checkout", "header"]));
    expect(screensFor("products", "phone").map((s) => s.id)).toContain("phone-menu");
    expect(screensFor("products", "phone").map((s) => s.id)).not.toContain("header");
    expect(screensFor("services", "desktop").map((s) => s.id)).toContain("book");
    expect(screensFor("services", "desktop").map((s) => s.id)).not.toContain("bag");
  });

  it("leaves out a screen the starter turns off", () => {
    expect(screensFor("products", "desktop", { showQuickView: false }).map((s) => s.id)).not.toContain("quick-view");
    for (const headerLayout of ["minimal", "boxes", "tabs", "notice"]) expect(screensFor("products", "desktop", { headerLayout }).map((s) => s.id), headerLayout).not.toContain("shop-menu");
    for (const headerLayout of ["giant", "islands", "dock"]) expect(screensFor("products", "desktop", { headerLayout }).map((s) => s.id), headerLayout).toContain("shop-menu");
  });

  it("fully checks only starters that exist", () => {
    for (const id of FULLY_CHECKED_STARTERS) expect(THEME_LIBRARY.some((t: any) => t.id === id), id).toBe(true);
  });
});

describe("what a starter's sample shop must let the check reach (part 2)", () => {
  it("gives a starter's buy box the blocks only some products need, shown beside Add to bag", async () => {
    const { withNeededBlocks } = await import("./presetContent");
    const list = withNeededBlocks([{ id: "heading-0", type: "heading" }, { id: "buy-1", type: "buy" }, { id: "details-2", type: "details" }]);
    expect(list.map((b) => b.type)).toEqual(["heading", "boxSet", "addOns", "giftCard", "buy", "backInStock", "details"]);
    expect(list.some((b: any) => b.hidden)).toBe(false);
    // A starter that places or hides one itself keeps its choice.
    const own = withNeededBlocks([{ id: "b", type: "buy" }, { id: "g", type: "giftCard", hidden: true } as any]);
    expect(own.filter((b) => b.type === "giftCard")).toEqual([{ id: "g", type: "giftCard", hidden: true }]);
  });

  it("makes Larder's sample shop hold a sold-out product", () => {
    const larder: any = THEME_LIBRARY.find((t: any) => t.id === "starter-larder");
    expect(larder.content.sampleProducts.filter((p: any) => p.soldOut)).toHaveLength(1);
  });

  it("builds the preview's sample paid order from the sample shop, saved nowhere", async () => {
    const { previewSampleOrder, PREVIEW_ORDER_ID } = await import("../../features/site/previewSampleCart");
    const order = previewSampleOrder([{ id: "a", title: "Loaf", retailPrice: 9, photos: [] }]);
    expect(order).toMatchObject({ id: PREVIEW_ORDER_ID, paymentStatus: "paid", total: 9, sample: true });
    expect(order.items).toHaveLength(1);
  });

  it("shows the sample order with a number written like a real one, and never touches a real order's", async () => {
    const { previewSampleOrder, PREVIEW_ORDER_ID, shownOrderNumber } = await import("../../features/site/previewSampleCart");
    expect(shownOrderNumber(previewSampleOrder([]), PREVIEW_ORDER_ID)).toMatch(/^[A-Z2-9]{4}-\d{6}-[A-Z2-9]{4}$/);
    expect(shownOrderNumber({ id: "ABCD-123456-EFGH" }, "ABCD-123456-EFGH")).toBe("ABCD-123456-EFGH");
    expect(shownOrderNumber(null, PREVIEW_ORDER_ID)).toBe(PREVIEW_ORDER_ID);
  });
});

describe("sizes and colours screens (plan step 10)", () => {
  it("walks colour photos and a combination not made only where the sample shop has them", () => {
    const ids = (samples: any[]) => screensFor("products", "desktop", {}, {}, samples).map((s) => s.id);
    expect(ids([])).not.toContain("colour-photos");
    expect(ids([])).not.toContain("not-made");
    expect(ids([{ choicePhotos: { Oat: ["/a.jpg"] } }])).toContain("colour-photos");
    expect(ids([{ notMade: ["Navy / XL"] }])).toContain("not-made");
    expect(ids([])).toContain("quick-view-choices");
    expect(ids([])).not.toContain("bag-sized");
    expect(ids([{ options: [{ name: "Size", values: ["S", "M"] }] }])).toContain("bag-sized");
    expect(screensFor("products", "desktop", { showQuickView: false }).map((s) => s.id)).not.toContain("quick-view-choices");
  });

  it("Warehouse walks all four", () => {
    const look: any = THEME_LIBRARY.find((t: any) => t.id === "starter-warehouse");
    const ids = screensFor("products", "desktop", look.global, look.content.sections, look.content.sampleProducts).map((s) => s.id);
    expect(ids).toEqual(expect.arrayContaining(["colour-photos", "not-made", "quick-view-choices", "bag-sized"]));
  });
});
