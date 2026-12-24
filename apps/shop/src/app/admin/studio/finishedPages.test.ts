import { describe, expect, it } from "vitest";
import { getSectionMeta } from "../ThemeEditorExtensions";
import { FINISHED_PAGES, finishedPage, finishedPagesFor } from "./finishedPages";

const photo = (n: number) => ({ url: `/p${n}.jpg`, alt: `Photo ${n}` });
const shop = { photos: [photo(1)], samples: { photos: [photo(2), photo(3)], imageKeys: () => [] } } as any;

describe("finished pages", () => {
  it("arrive as drafts marked as sample words, with their own words first and only known parts", () => {
    for (const choice of FINISHED_PAGES) {
      const { page, parts } = finishedPage(choice, shop, []);
      expect(page).toMatchObject({ status: "draft", sample: true, title: choice.title, slug: choice.slug });
      expect(parts[0].type).toBe("PageContentSection");
      for (const part of parts) expect(getSectionMeta(part.type), part.type).toBeTruthy();
      // Said in plain sentences: no brackets, no made-up facts such as prices or days.
      expect(JSON.stringify([page.body, choice.parts])).not.toMatch(/\[[A-Z]|\$[1-9]|\b[1-9]\d* days/);
    }
  });
  it("never repeats a photo while there are others, and marks a sample one", () => {
    const { parts } = finishedPage(FINISHED_PAGES.find(p => p.id === "about")!, shop, []);
    const words = parts[0], beside = parts[2];
    expect([words.settings.imageUrl, beside.settings.imageUrl]).toEqual(["/p1.jpg", "/p2.jpg"]);
    expect(words.sample).toBeUndefined();
    expect(finishedPage(FINISHED_PAGES[0], { ...shop, photos: [] }, []).parts[0].sample).toBe(true);
  });
  it("gives a second page of the same kind its own address", () => {
    expect(finishedPage(FINISHED_PAGES[0], {}, [{ slug: "about" }]).page.slug).not.toBe("about");
  });
  it("offers submissions to bookshops only and one blog page", () => {
    const ids = (books: boolean, pages: any[] = []) => finishedPagesFor({ books, pages }).map(p => p.id);
    expect(ids(true)).toContain("submissions");
    expect(ids(false)).not.toContain("submissions");
    expect(ids(true, [{ listsPosts: true }])).not.toContain("journal");
    const words = JSON.stringify(finishedPagesFor({ books: false, pages: [] }));
    expect(words).not.toMatch(/\bbooks?\b(?!"?:)|author|edition/i);
  });
});
