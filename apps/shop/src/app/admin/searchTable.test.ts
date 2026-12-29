import { describe, expect, it } from "vitest";
import { changesIn, sharedTitles, leftToSave } from "./SearchTable";
import { askedLook, ideasLook, shoppingLook, speedLook } from "./worthALook";

const page = (id: string, title: string, description = "", shown = title): any => ({ item: { kind: "product", id, title: id }, saved: { title, description }, shown: { title: shown, description: "" }, ready: { title: "", description: "" }, about: "", url: "" });
const typed = (id: string, title: string, description = "") => new Map([[`product:${id}`, { title, description }]]);

describe("Edit as a table", () => {
  it("saves only pages whose words really changed, without the spaces around them", () => {
    const pages = [page("mug", "Moss mug", "A mug."), page("bowl", "Bowl")];
    expect(changesIn(pages, typed("mug", " Moss mug ", "A mug. "))).toEqual([]);
    expect(changesIn(pages, typed("bowl", " Nesting bowls "))).toEqual([{ page: pages[1], words: { title: "Nesting bowls", description: "" } }]);
    expect(changesIn(pages, typed("mug", "", "A mug."))[0].words.title).toBe("");
  });
  it("notices two pages with one title, also one Google makes from the page's name", () => {
    const pages = [page("mug", "Moss mug"), page("bowl", "", "", "Bowl")];
    expect(sharedTitles(pages, new Map()).size).toBe(0);
    expect([...sharedTitles(pages, typed("mug", "bowl"))]).toEqual(["bowl"]);
  });
});

describe("Also worth a look", () => {
  it("says how fast the shop opened on phones, once enough people came", () => {
    expect(speedLook([]).needs).toBeUndefined();
    expect(speedLook([{ vitals: { phone_ggg: 90, phone_ogg: 10 } }])).toMatchObject({ needs: false, text: "90% of phone visits opened within 2.5 seconds. That’s good." });
    expect(speedLook([{ vitals: { phone_ggg: 30, phone_pgg: 70 } }])).toMatchObject({ needs: true });
    expect(speedLook([{ vitals: { phone_ggg: 40 } }]).text).toBe("Every phone visit opened within 2.5 seconds. That’s good.");
  });
  it("shows Google Shopping only when it could be read", () => {
    expect(shoppingLook(null)).toBeNull();
    expect(shoppingLook({ available: false, problems: [] })).toBeNull();
    expect(shoppingLook({ available: true, problems: [{} as any] })).toMatchObject({ needs: true, text: "One product isn’t showing. See why." });
    expect(shoppingLook({ available: true, problems: [] })!.needs).toBe(false);
  });
  it("names the search in the shop that failed most", () => {
    expect(askedLook([{ noResults: { teapot: 5, vase: 2 } }, { noResults: { teapot: 6 } }])).toMatchObject({ needs: true, text: "“teapot” found nothing, 11 times." });
    expect(askedLook([{}]).needs).toBe(false);
  });
  it("offers what people search for first, else something from the shop", () => {
    const shop = { books: [{ id: "a", title: "Moss mug", status: "published" }], pages: [], settings: {} };
    expect(ideasLook([{ key: "how to care for stoneware", impressions: 80, clicks: 1, position: 12 } as any], shop)!.text).toContain("“how to care for stoneware” was searched 80 times");
    expect(ideasLook(null, shop)!.text).toContain("The story behind Moss mug");
    expect(ideasLook(null, { ...shop, books: [] })).toBeNull();
  });
});

it("keeps the words typed while a save was running, and the pages that failed", () => {
  const words = (title: string) => ({ title, description: "" }), sent = new Map([["product:a", words("A")], ["product:b", words("B")], ["product:c", words("C")]]);
  const now = new Map([...sent, ["product:b", words("B again")], ["product:d", words("D")]]);
  expect([...leftToSave(now, sent, [{ item: { kind: "product", id: "c" } } as any]).values()].map((w) => w.title)).toEqual(["B again", "C", "D"]);
});
