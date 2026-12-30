import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { wrappedPictures } from "../../../../scripts/build-wrapped.mjs";
import { THEME_LIBRARY } from "../../admin/studio/themeLibrary";
import { presetSections } from "../../admin/studio/presetContent";
import { SERVICES_ABOUT, SERVICES_ANNOUNCEMENT } from "../../admin/sells";
import { neverTookBookings, withoutEarlyBanner } from "./servicesStorefront";
import { FULL_FROM, OPENING_PICTURES, SIGNS, TELL_ME_WHEN, filled, isWrapped, openingSections, openingState, spreadWords, wrappedAttrs, wrappedThing } from "./openingDay";

const FOLDER = "public/starters/wrapped/";
const book = (n: number, more: any = {}) => ({ id: `b${n}`, slug: `b${n}`, title: `Mug ${n}`, status: "published", retailPrice: 10 + n, stockLevel: 3, photos: [{ url: `/m${n}.jpg` }], ...more });
const design = (id: string, more: any = {}) => ({ themeBase: { id }, copy: { siteName: "Fern & Kiln" }, ...more });
const home = (id: string) => presetSections(THEME_LIBRARY.find((t) => t.id === id) as any).heroPage.map((s: any, i: number) => ({ ...s, id: `s${i}`, sample: true }));
const page = (id: string, books: any[] = [], signUp = true, sections = home(id)) => openingSections(sections, books, openingState(design(id), books, { signUp })!, design(id));
const rowsOf = (sections: any[]) => sections.filter((s) => s.settings.__row).map((s) => s.settings.__row);

describe("the drawings", () => {
  it("are the ones the script draws today", () => {
    const drawn: Record<string, string> = wrappedPictures();
    const saved = readdirSync(FOLDER, { recursive: true }).map((f) => String(f).replace(/\\/g, "/")).filter((f) => f.endsWith(".svg"));
    expect(saved.sort()).toEqual(Object.keys(drawn).sort());
    expect(saved.filter((f) => readFileSync(FOLDER + f, "utf8").replace(/\r/g, "") !== drawn[f])).toEqual([]);
  });
  it("exist for every picture a page asks for, in every starter", () => {
    for (const id of Object.keys(OPENING_PICTURES)) for (const books of [[], [book(1)]]) {
      const asked = [...JSON.stringify(page(id, books)).matchAll(/\/starters\/wrapped\/([^"]+)/g)].map((m) => m[1]);
      expect(asked.length, id).toBeGreaterThan(3);
      for (const file of asked) expect(() => readFileSync(FOLDER + file), `${id}: ${file}`).not.toThrow();
    }
  });
});

describe("when a shop is still opening", () => {
  const shop = { signUp: true };
  it("is until it has four products shoppers can see", () => {
    expect(openingState(design("starter-homeware"), [], shop)).toEqual({ starter: "starter-homeware", own: 0, signUp: true });
    expect(openingState(design("starter-homeware"), [book(1)], shop)?.own).toBe(1);
    expect(openingState(design("starter-homeware"), Array.from({ length: FULL_FROM }, (_, i) => book(i)), shop)).toBeNull();
  });
  it("never is with the switch off, in a shop of services, on another website or while the designer's samples show", () => {
    expect(openingState(design("starter-homeware", { openingDay: false }), [], shop)).toBeNull();
    expect(openingState(design("starter-homeware"), [], { ...shop, services: true })).toBeNull();
    expect(openingState({}, [], shop)).toBeNull();
    expect(openingState(design("constructor"), [], shop)).toBeNull();
    expect(openingState(design("starter-homeware"), [book(1, { sample: true })], shop)).toBeNull();
  });
});

describe("a wrapped thing", () => {
  it("has no price, no address of its own and can't be pressed", () => {
    const thing = wrappedThing("starter-homeware", 13, design("starter-homeware"));
    expect(isWrapped(thing)).toBe(true);
    expect(thing).not.toHaveProperty("retailPrice");
    expect(wrappedAttrs(thing)).toEqual({ inert: true, "data-wrapped": "" });
    expect(wrappedAttrs(book(1))).toEqual({});
  });
  it("gives its place to a real product, which always comes first", () => {
    const opening = openingState(design("starter-homeware"), [book(1), book(2)], { signUp: true })!;
    const row = filled([book(1), book(2)], 4, opening, design("starter-homeware"));
    expect(row.map(isWrapped)).toEqual([false, false, true, true]);
    expect(filled([1, 2, 3], 2, opening, {})).toHaveLength(3);
  });
});

describe("the home page of every starter", () => {
  for (const id of Object.keys(OPENING_PICTURES)) it(`${id} opens with the shop's own name and no words of the sample shop`, () => {
    const before = home(id), after = page(id), said = JSON.stringify(after.map((s) => ({ ...s.settings, __row: undefined, productCategory: undefined })));
    expect(said).toContain("Fern & Kiln opens soon");
    for (const s of before) for (const key of ["title", "body", "note", "subtitle"]) {
      const words = s.settings?.[key];
      if (typeof words === "string" && words.length > 12) expect(said, `${key}: ${words}`).not.toContain(JSON.stringify(words).slice(1, -1));
    }
    expect(said.includes(TELL_ME_WHEN)).toBe(true);
    expect(JSON.stringify(page(id, [], false))).not.toContain(TELL_ME_WHEN);
    expect(before).toEqual(home(id));
  });
  it("shows each of the shop's products once across the sample rows", () => {
    for (const id of Object.keys(OPENING_PICTURES)) for (const n of [1, 2, 3]) {
      const books = Array.from({ length: n }, (_, i) => book(i)), shown = rowsOf(page(id, books)).flat().filter((b) => !isWrapped(b)).map((b) => b.id);
      expect(new Set(shown).size, `${id} with ${n}`).toBe(n);
      expect(shown, `${id} with ${n}`).toHaveLength(n);
    }
  });
});

describe("a part the owner made theirs", () => {
  const mine = { id: "mine", type: "RichTextSection", settings: { title: "We throw every pot" } };
  it("stays exactly as it is", () => {
    const sections = [{ ...home("starter-homeware")[0], sample: undefined }, mine, ...home("starter-homeware").slice(1)];
    const after = page("starter-homeware", [], true, sections);
    expect(after[0]).toBe(sections[0]);
    expect(after[1]).toBe(mine);
  });
  it("keeps the products they chose in their own row, and fills the line", () => {
    const row = { id: "row", type: "ProductShowcaseGridSection", settings: { title: "Mugs", columnsDesktop: 4, productLimit: 8 } };
    const [after] = page("starter-homeware", [book(1)], true, [row]);
    expect(after.settings.title).toBe("Mugs");
    expect(after.settings.__row.map(isWrapped)).toEqual([false, true, true, true]);
  });
});

describe("a website that sells time", () => {
  const signed = (id: string, books: any[] = [], signUp = true, sections = home(id)) => openingSections(sections, books, openingState(design(id), books, { signUp, services: true, unopened: true })!, design(id));
  it("has its clock sign out until the shop first takes bookings", () => {
    for (const id of Object.keys(SIGNS)) {
      expect(openingState(design(id), [], { signUp: true, services: true, unopened: true })?.sign).toBe(true);
      expect(openingState(design(id), [], { signUp: true, services: true })).toBeNull();
      expect(openingState(design(id, { openingDay: false }), [], { signUp: true, unopened: true })).toBeNull();
    }
    expect(neverTookBookings({}, false)).toBe(true);
    // A shop that closed for a while has opened before.
    expect(neverTookBookings({ bookingsLive: false }, false)).toBe(false);
    expect(neverTookBookings({ previewBookings: { services: [] } }, true)).toBe(false);
    expect(neverTookBookings({ previewBookings: { services: [], unopened: true } }, true)).toBe(true);
  });
  it("opens with the shop's name, keeps its own picture and puts the sign where the price list goes", () => {
    for (const id of Object.keys(SIGNS)) {
      const before = home(id), [first, sign, ...rest] = signed(id);
      expect(first.settings.title).toBe("Fern & Kiln opens soon");
      expect(first.settings.imageUrl).toBe(before[0].settings.imageUrl);
      expect(first.settings.ctaUrl).toBe(TELL_ME_WHEN);
      expect(sign.settings).toMatchObject({ title: "Booking opens soon", cardStyle: "halves" });
      expect(sign.settings.items).toHaveLength(3);
      expect(!!sign.settings.bgColor).toBe(id === "starter-workshop");
      expect(() => readFileSync(`public${sign.settings.imageUrl}`)).not.toThrow();
      expect(rest).toEqual([]);
      expect(JSON.stringify(signed(id, [], false))).not.toContain(TELL_ME_WHEN);
      expect(before).toEqual(home(id));
    }
  });
  it("keeps the owner's own parts, and a row once there is something to sell", () => {
    const mine = { id: "mine", type: "RichTextSection", settings: { title: "We throw every pot" } };
    expect(signed("starter-workshop", [], true, [...home("starter-workshop"), mine]).at(-1)).toBe(mine);
    expect(signed("starter-workshop", [book(1)]).map((s) => s.type)).toContain("ProductShowcaseGridSection");
  });
  it("doesn't say Book online any time meanwhile", () => {
    const shop = (more: any = {}) => ({ design: design("starter-salon", { announcementText: SERVICES_ANNOUNCEMENT }), ...more });
    expect(withoutEarlyBanner(shop(), false).design.announcementText).toBe("");
    expect(withoutEarlyBanner({ design: design("starter-salon", { copy: { footerAbout: SERVICES_ABOUT } }) }, false).design.copy.footerAbout).toBe("");
    expect(withoutEarlyBanner(shop({ bookingsLive: true }), false).design.announcementText).toBe(SERVICES_ANNOUNCEMENT);
    expect(withoutEarlyBanner({ design: design("starter-salon", { announcementText: "Closed in May" }) }, false).design.announcementText).toBe("Closed in May");
  });
});

it("spreads a line over four places", () => {
  expect(spreadWords("We open very soon", 4)).toEqual(["We", "open", "very", "soon"]);
  expect(spreadWords("Soon", 4)).toEqual(["Soon", "", "", ""]);
  expect(spreadWords("On ouvre dans très peu de temps", 4).join(" ")).toBe("On ouvre dans très peu de temps");
});
