import { describe, expect, it } from "vitest";
import { clockWords, firstWindow, hoursSentence, weekOf } from "./openerHours";
import { foundRows, nameFromFile, needsImporter, productBase, shelfRow, typedPrice } from "./openerProducts";
import { starterForOffer } from "./stageStarters";
import { STARTER_SITES } from "../lookGallery";
import { planShopMove } from "../shopMove";

describe("the opener's opening hours in one sentence", () => {
  it("says a run of days, loose days, every day and a week with different times", () => {
    expect(hoursSentence(weekOf([1, 2, 3, 4, 5], "10:00", "17:00"), false)).toBe("Monday to Friday, 10 am to 5 pm.");
    expect(hoursSentence(weekOf([2, 6], "09:30", "12:00"), false)).toBe("Tuesday and Saturday, 9:30 am to 12 pm.");
    expect(hoursSentence(weekOf([0, 1, 2, 3, 4, 5, 6], "10:00", "17:00"), false)).toMatch(/^Every day/);
    const mixed = weekOf([1, 2], "10:00", "17:00"); mixed[2] = [{ start: "12:00", end: "20:00" }];
    expect(hoursSentence(mixed, false)).toBe("Monday and Tuesday, at different times.");
    expect(hoursSentence(weekOf([], "10:00", "17:00"), false)).toBe("No hours yet.");
    expect(hoursSentence(weekOf([1, 2, 3], "10:00", "17:30"), true)).toBe("Du lundi au mercredi, de 10 h à 17 h 30.");
  });
  it("reads the times to start from", () => {
    expect(firstWindow(weekOf([3], "08:00", "12:00"))).toEqual({ start: "08:00", end: "12:00" });
    expect(clockWords("00:15", false)).toBe("12:15 am");
  });
});

describe("the opener's products", () => {
  it("reads a price as people type it, and refuses what isn't one", () => {
    expect([typedPrice("24"), typedPrice("$24,5"), typedPrice(" 0 ")]).toEqual([24, 24.5, 0]);
    for (const bad of ["", "-1", "1,000.00", "free", "2.345"]) expect(typedPrice(bad)).toBeNaN();
  });
  it("starts a photo's name from its file, and leaves a camera's own number empty", () => {
    expect(nameFromFile("the-inlet_front.jpg")).toBe("The inlet front");
    expect([nameFromFile("IMG_2041.HEIC"), nameFromFile("20261222 (1).png")]).toEqual(["", ""]);
  });
  it("Something else is never saved as a book", () => {
    expect(productBase("books").kind).toBe("book");
    expect(productBase("books", "other").kind).not.toBe("book");
  });
  it("what has a price and a photo goes on the shelves; the rest waits as a draft", () => {
    const csv = "Title,Price,Stock,Image URL\nMoth Zine,8,20,https://cdn.example/a.jpg\nPlain Zine,6,2,\n";
    const move = planShopMove(csv, [], [], { newKind: undefined }, { keepOptions: false });
    const rows = foundRows(move);
    expect(rows.map((r) => [r.title, r.needs, r.stock])).toEqual([["Moth Zine", null, 20], ["Plain Zine", "photo", 2]]);
    expect(rows.map((r) => shelfRow(r, 1).patch.status)).toEqual(["published", "draft"]);
    expect(shelfRow({ ...rows[0], stock: null }, 3).patch.stockLevel).toBe(3);
    expect(needsImporter(move.plan, move.moved)).toBe(false);
  });
});

describe("the website beside each page before one is picked", () => {
  const ask = { kind: "products", groups: [], books: false, does: "", lead: null } as any;
  const all = { known: STARTER_SITES, hidden: [] } as any;
  it("fits what they sell, and never one the control room hides", () => {
    expect(starterForOffer({ ...ask, groups: ["food"] }, all).id).toBe("starter-larder");
    expect(starterForOffer({ ...ask, kind: "services", does: "hair" }, all).id).toBe("starter-salon");
    const hidden = starterForOffer({ ...ask, groups: ["food"] }, { ...all, hidden: ["starter-larder"] });
    expect(hidden.id).not.toBe("starter-larder");
    expect(hidden.words).toBe("");
  });
});
