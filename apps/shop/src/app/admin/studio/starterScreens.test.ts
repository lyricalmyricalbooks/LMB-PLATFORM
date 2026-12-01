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
  });

  it("fully checks only starters that exist", () => {
    for (const id of FULLY_CHECKED_STARTERS) expect(THEME_LIBRARY.some((t: any) => t.id === id), id).toBe(true);
  });
});
