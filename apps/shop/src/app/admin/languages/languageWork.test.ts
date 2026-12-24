import { describe, expect, it } from "vitest";
import { withWebsiteWords, wordsMark } from "../../../shared/shopLanguages";
import { allWork, isDone, isWords, leftLine, mergedWords, progress, translationOf, websiteItems, type Schema } from "./languageWork";

const schema: Schema = {
  sectionFields: () => [{ key: "title", label: "Title", kind: "text" }, { key: "body", label: "Text", kind: "textarea" }, { key: "ctaLink", label: "Link", kind: "link" }],
  blockFields: () => [{ key: "caption", label: "Caption", kind: "text" }], blocksKey: () => "items", templates: [{ id: "heroPage", label: "Home" }, { id: "eventsPage", label: "Events" }],
};
const settings = {
  design: {
    categories: [{ id: "c", name: "Mugs" }],
    heroPage: { sections: [
      { type: "Hero", settings: { title: "Made slowly", body: "<p>By <b>hand</b></p>", ctaLink: "/shop", items: [{ id: "1", caption: "Mugs" }, { id: "2", caption: "$12" }] } },
      { type: "Hidden", visible: false, settings: { title: "Not shown" } }, { type: "Again", settings: { title: "Made slowly" } }] },
    eventsPage: { sections: [{ type: "E", settings: { title: "Come along" } }] },
    announcements: [{ text: "Free delivery this week" }],
    menus: { header: [{ id: "m", label: "Visit us", type: "url" }] },
    copy: { footerAbout: "We make mugs.", siteName: "Fern & Kiln" },
  },
};
const none = { words: [], fields: [] };
const book = { id: "b", title: "Mug", description: "A mug.", status: "published" };

describe("what there is to write", () => {
  it("lists what shoppers read, once each, without names, prices, links or hidden parts", () => {
    const items = websiteItems(settings, [], none, schema);
    expect(items.map((i) => [i.title, i.parts.map((p) => p.from)])).toEqual([
      ["Home page", ["Made slowly", "<p>By <b>hand</b></p>", "Mugs"]], ["On every page", ["Free delivery this week"]], ["Menus", ["Visit us"]], ["About your shop", ["We make mugs."]]]);
    expect(items[0].parts.map((p) => p.look)).toEqual(["line", "rich", "line"]);
    expect(websiteItems({ ...settings, eventsLive: true }, [], none, schema)[1].title).toBe("Events");
    expect([isWords("https://a.example"), isWords("{{shop.name}}"), isWords("$5.00"), isWords("Hi")]).toEqual([false, false, false, true]);
  });

  it("saved words show on the website, and a category keeps its name", () => {
    const items = websiteItems(settings, [], none, schema);
    const words = mergedWords({ words: [{ from: "Not shown", to: "Oculto" }], fields: ["old"] }, items, items[0], { w0: "Hecho despacio", w2: "Tazas" });
    expect(words.words).toEqual([{ from: "Made slowly", to: "Hecho despacio" }, { from: "Mugs", to: "Tazas" }, { from: "Not shown", to: "Oculto" }]);
    const shown = withWebsiteWords(settings.design, words) as any;
    expect(shown.heroPage.sections[0].settings.title).toBe("Hecho despacio");
    expect(shown.heroPage.sections[0].settings.items[0].caption).toBe("Tazas");
    expect(shown.categories).toBe(settings.design.categories);
    const again = websiteItems(settings, [], words, schema);
    expect(mergedWords(words, again, again[0], { w0: "" }).words.some((w) => w.from === "Made slowly")).toBe(false);
  });

  it("counts a product as written when every part is, and says so when the original changes", () => {
    const shop = { books: [book, { ...book, id: "draft", status: "draft" }], pages: [], posts: [], settings: {}, words: none };
    const [item] = allWork(shop, "es", schema);
    expect(leftLine(item)).toBe("Name and description");
    const saved = translationOf(item, { title: " Taza ", description: "" });
    expect(saved).toEqual({ title: "Taza", of: { title: wordsMark("Mug") } });
    const after = (b: any) => allWork({ ...shop, books: [b] }, "es", schema)[0];
    expect(leftLine(after({ ...book, translations: { es: saved } }))).toBe("Description");
    const all = { es: translationOf(item, { title: "Taza", description: "Una taza." }) };
    expect(isDone(after({ ...book, translations: all }))).toBe(true);
    expect(leftLine(after({ ...book, title: "Big mug", translations: all }))).toBe("Changed since you wrote it");
  });

  it("the ring is full only when nothing is left", () => {
    const [item] = allWork({ books: [book], pages: [], posts: [], settings: {}, words: none }, "es", schema);
    const done = { ...item, parts: [] };
    expect(progress([...Array(300).fill(done), item])).toMatchObject({ percent: 99, left: "1 thing left" });
    expect(progress([done, ...Array(300).fill(item)]).percent).toBe(1);
    expect(progress([done]).left).toBe("All done");
  });
});
