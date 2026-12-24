import { expect, test } from "vitest";
import { journalLinks, journalResults, namedProducts } from "./journalDiscovery";
import { cleanPost } from "../../../shared/journalPosts";
const post = { id: "one", ...cleanPost({ title: "First snow", tags: ["Travel"], authorName: "Élodie", excerpt: "Winter", translations: { fr: { title: "Première neige" } } }) };
test("combines the selected topic, localized title, fallback excerpt and author", () => {
  expect(journalResults([post], "fr", "travel", "elodie premiere winter")).toEqual([post]);
  expect(journalResults([post], "en", "", "neige")).toEqual([]);
  expect(journalResults([post], "en", "food", "snow")).toEqual([]);
  expect(journalResults([post], "en", "", "  ")).toEqual([post]);
});

test("topic and article links return to filtered results", () => {
  const links = journalLinks();
  expect(links.article("ete")).toBe("/journal/ete");
  expect(links.back({ journalTag: "100% été", journalQuery: "a & b" })).toBe("/journal/tag/100%25%20%C3%A9t%C3%A9");
  expect(links.back({ journalTag: {}, journalQuery: 42 })).toBe("/journal");
});

test("a post leads to the products it names in full, in the order it names them", () => {
  const products = ["Bowl", "Round bud vase", "Tea & toast plate", "Studio mug moss"].map((title) => ({ title }));
  expect(namedProducts("<p>The <b>tea &amp; toast</b> plate, then a bowl beside the round bud vase. A studio mug too.</p>", products).map((p) => p.title)).toEqual(["Tea & toast plate", "Round bud vase"]);
  expect(namedProducts("", products)).toEqual([]);
});
