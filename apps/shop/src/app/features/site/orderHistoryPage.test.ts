import { expect, test } from "vitest";
import { historyPage, PAGE_SIZE } from "./orderHistoryPage";

test("leaves the lookahead for the next page and advances past previously seen rows", () => {
  const docs = Array.from({ length: PAGE_SIZE + 1 }, (_, i) => ({ id: String(i) }));
  const page = historyPage(docs, [docs[0]]);
  expect(page.rows).toEqual(docs.slice(1, PAGE_SIZE));
  expect(page.next).toBe(docs[PAGE_SIZE - 1]);
  expect(historyPage(docs, docs).next).toBe(page.next);
  expect(historyPage(docs.slice(1), []).next).toBeNull();
});
