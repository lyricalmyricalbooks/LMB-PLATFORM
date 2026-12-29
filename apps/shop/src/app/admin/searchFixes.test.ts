import { afterEach, beforeEach, expect, it, vi } from "vitest";
const noteFixes = vi.hoisted(() => vi.fn(async (_pages: { key: string; name: string }[]) => ({ noted: 1 })));
vi.mock("./googleAnalytics", () => ({ googleAnalyticsApi: { noteFixes } }));
import { noteSearchWords } from "./searchFixes";

beforeEach(() => { vi.useFakeTimers(); noteFixes.mockClear(); });
afterEach(() => { vi.useRealTimers(); });

it("sends pages saved close together once, and only those whose Google words changed", async () => {
  noteSearchWords("product", "a", { metaTitle: "New", title: "Mug" }, { metaTitle: "Old", status: "published" });
  noteSearchWords("page", "b", { seoTitle: "New" }, { title: "About", status: "published" });
  noteSearchWords("product", "c", { metaTitle: "Same ", price: 9 }, { title: "Bowl", metaTitle: "Same", status: "published" });
  noteSearchWords("product", "d", { metaTitle: "New" }, { title: "Draft", status: "draft" });
  noteSearchWords("product", "e", { metaTitle: "New" }, undefined);
  await vi.runAllTimersAsync();
  expect(noteFixes.mock.calls).toEqual([[[{ key: "product:a", name: "Mug" }, { key: "page:b", name: "About" }]]]);
});

it("sends a big round of changes in messages the server takes whole", async () => {
  for (let i = 0; i < 130; i++) noteSearchWords("product", `p${i}`, { metaTitle: "New" }, { title: `Mug ${i}`, status: "published" });
  await vi.runAllTimersAsync();
  expect(noteFixes.mock.calls.map(([pages]) => pages.length)).toEqual([60, 60, 10]);
});
