import { expect, test } from "vitest";
import { journalResults } from "./journalDiscovery";
import { cleanPost } from "../../../shared/journalPosts";
const post = { id: "one", ...cleanPost({ title: "First snow", tags: ["Travel"], authorName: "Élodie", excerpt: "Winter", translations: { fr: { title: "Première neige" } } }) };
test("combines the selected topic, localized title, fallback excerpt and author", () => {
  expect(journalResults([post], "fr", "travel", "elodie premiere winter")).toEqual([post]);
  expect(journalResults([post], "en", "", "neige")).toEqual([]);
  expect(journalResults([post], "en", "food", "snow")).toEqual([]);
  expect(journalResults([post], "en", "", "  ")).toEqual([post]);
});
