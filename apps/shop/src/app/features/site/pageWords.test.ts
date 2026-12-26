import { expect, it } from "vitest";
import { followsPageLook, showsPageWords } from "./pageWords";
it("tells page words in the look of every page from words with a layout of their own", () => {
  const part = (settings: any) => ({ type: "PageContentSection", settings });
  expect([part({}), part({ design: "story" }), part({ design: "half" }), part({ ownStyle: true })].map(followsPageLook)).toEqual([true, false, false, false]);
  expect(showsPageWords(part({ design: "story" }))).toBe(true);
  expect(followsPageLook({ type: "ContactFormSection", settings: { layout: "photo" } })).toBe(false);
});
