// @vitest-environment jsdom
import { beforeEach, expect, test, vi } from "vitest";
const told = vi.hoisted(() => vi.fn());
vi.mock("./stillThinking", () => ({ tellAsReader: told }));
import { tellSaved } from "./savedList";
import { onSavedList, WISHLIST_KEY } from "./wishlist";

beforeEach(() => { sessionStorage.clear(); localStorage.clear(); told.mockReset(); vi.useFakeTimers(); });

test("the same list is sent once a visit, and again when it changes or wasn't taken", async () => {
  told.mockResolvedValueOnce(false).mockResolvedValue(true);
  await tellSaved(["a"]); await tellSaved(["a"]); await tellSaved(["a"]); await tellSaved([]);
  expect(told.mock.calls.map(([body]) => body)).toEqual([{ action: "noteSaved", ids: ["a"] }, { action: "noteSaved", ids: ["a"] }, { action: "noteSaved", ids: [] }]);
});

test("nothing happens for a shopper who has saved nothing; quick changes count once", () => {
  const heard = vi.fn();
  const stop = onSavedList(heard);
  vi.advanceTimersByTime(10000);
  expect(heard).not.toHaveBeenCalled();
  localStorage.setItem(WISHLIST_KEY, '["a","b"]');
  window.dispatchEvent(new CustomEvent("fm_wishlist_change")); window.dispatchEvent(new CustomEvent("fm_wishlist_change"));
  vi.advanceTimersByTime(10000);
  expect(heard.mock.calls).toEqual([[["a", "b"]]]);
  stop();
});
