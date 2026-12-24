// What each place would refuse, by the limits in its own help pages, and the by-hand places kept in settings.
import { describe, expect, it } from "vitest";
import { AD_APPS } from "../apps/appIds";
import { PLACES, addedPlaces, checkPlace, listedProducts, placeById, unmeasured } from "./places";
import { analyticsKey } from "../../lib/analyticsKeys";

const photo = (side: number, url = "https://img.example/a.jpg") => ({ url, width: side, height: side + 200 });
const mug = { id: "mug", slug: "mug", title: "Mug", retailPrice: 20, description: "A mug.", photos: [photo(1200)] };
const listed = (books: any[]) => listedProducts("https://shop.example", books, { currency: "CAD" });
const check = (id: string, books: any[], options: any = {}) => checkPlace(placeById(id)!, listed(books), { now: new Date("2026-12-24T12:00:00Z"), country: "CA", ...options });
const ids = (rows: Array<{ id: string }>) => rows.map((r) => r.id);

describe("the places", () => {
  it("each have a real ad app, a file, three steps and sources saved the way Analytics saves them", () => {
    for (const p of PLACES) {
      expect(AD_APPS[p.adApp], p.id).toBeTruthy();
      expect(p.file).toMatch(/\.(xml|csv)$/);
      expect(p.steps).toHaveLength(3);
      for (const s of p.sources) expect(analyticsKey(s)).toBe(s);
    }
    expect(new Set(PLACES.flatMap((p) => p.sources)).size).toBe(PLACES.flatMap((p) => p.sources).length);
  });
  it("Microsoft never gets the CSV file, which it can't read", () => expect(placeById("microsoft")!.file).toMatch(/\.xml$/));
  it("keeps only known places with a real date", () => {
    expect(addedPlaces({ google: "2026-12-24T10:00:00Z", reddit: "soon", other: "2026-12-24T10:00:00Z" })).toEqual({ google: "2026-12-24T10:00:00Z" });
    expect(addedPlaces(null)).toEqual({});
    expect(addedPlaces(["google"])).toEqual({});
  });
});

describe("what a place would refuse", () => {
  it("takes a product with a price and a big enough photo everywhere", () => {
    for (const p of PLACES) expect(ids(check(p.id, [mug]).ready), p.id).toEqual(["mug"]);
  });
  it("names a missing price before a missing photo", () => {
    expect(check("google", [{ ...mug, retailPrice: undefined, photos: [] }]).fix[0]).toMatchObject({ id: "mug", trouble: "price" });
    expect(check("google", [{ ...mug, photos: [] }]).fix[0]).toMatchObject({ trouble: "photo", why: "No photo" });
  });
  it("measures the shorter side against each place's own smallest photo", () => {
    const small = [{ ...mug, photos: [photo(320)] }];
    expect(check("tiktok", small).fix[0].trouble).toBe("small");
    expect(check("snapchat", small).ready).toHaveLength(1);
    expect(check("microsoft", small).ready).toHaveLength(1);
    expect(check("pinterest", small).ready).toHaveLength(1);
  });
  it("says from when Google's bigger photo rule counts, and drops the date once it does", () => {
    const small = [{ ...mug, photos: [photo(320)] }];
    expect(check("google", small).fix[0].why).toBe("The photo is too small for Google from January 31");
    expect(check("google", small, { now: new Date("2027-02-02T12:00:00Z") }).fix[0].why).toBe("The photo is too small for Google");
  });
  it("a photo saved without its size counts as fine until it is measured", () => {
    const books = [{ ...mug, photos: [{ url: "https://img.example/old.jpg" }] }];
    expect(unmeasured(books, {})).toEqual(["https://img.example/old.jpg"]);
    expect(check("reddit", books).ready).toHaveLength(1);
    expect(check("reddit", books, { measured: { "https://img.example/old.jpg": 200 } }).fix).toHaveLength(1);
    expect(unmeasured(books, { "https://img.example/old.jpg": 200 })).toEqual([]);
  });
  it("leaves out what the owner hid and, on Facebook and Instagram, downloads", () => {
    expect(ids(check("google", [{ ...mug, seoNoindex: true }]).left)).toEqual(["mug"]);
    const download = { ...mug, id: "pdf", kind: "ebook" };
    expect(check("meta", [download]).left[0].why).toContain("doesn't take downloads");
    expect(check("meta", [download]).ready).toHaveLength(0);
  });
  it("skips drafts altogether", () => {
    const c = check("google", [{ ...mug, id: "d", title: "Draft", status: "draft", photos: [] }]);
    expect([...c.fix, ...c.ready, ...c.left]).toEqual([]);
  });
});
