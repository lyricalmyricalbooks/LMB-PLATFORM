// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import { pendingGroups, pendingReview } from "../src/lib/pending-changes.js";

it("groups without copying private sale data or changing upload order", () => {
  const items = [
    { bookId: "one", ts: 50, state: { email: "private" }, retryAt: 250 },
    { bookId: "two", ts: 10, adopted: true, retryAt: 85 },
    { bookId: "one", ts: 40, retryAt: 200 },
  ];
  const before = structuredClone(items);
  const result = pendingGroups(items, items[1], 100);
  expect(result).toEqual([
    { bookId: "two", oldest: 10, sending: true, count: 1, recovered: 1, retryAt: null },
    { bookId: "one", oldest: 40, sending: false, count: 2, recovered: 0, retryAt: 200 },
  ]);
  expect(items).toEqual(before);
});

it("gates retries on connectivity and publisher access and clears the list when access changes", () => {
  document.body.innerHTML = '<button id="pending-open"></button><dialog id="pending-review"><h2></h2><p data-summary></p><ul></ul><button data-retry></button><button data-close></button></dialog>';
  const dialog = document.querySelector("dialog");
  dialog.showModal = () => { dialog.open = true; };
  dialog.close = () => { dialog.open = false; dialog.dispatchEvent(new Event("close")); };
  const data = { items: [{ bookId: "one" }], title: () => "<b>Tea</b>", online: false, ready: true, atRisk: true };
  let allowed = false;
  const retry = vi.fn();
  const render = pendingReview({ read: () => allowed ? data : null, retry });
  render();
  const show = document.querySelector("#pending-open");
  expect(show.hidden).toBe(true);
  allowed = true;
  render();
  show.click();
  expect(dialog.textContent).toContain("Keep this tab open");
  expect(dialog.querySelector("b")).toBeNull();
  const action = dialog.querySelector("[data-retry]");
  expect(action.disabled).toBe(true);
  data.online = true;
  render();
  data.busy = true;
  action.click();
  expect(retry).not.toHaveBeenCalled();
  data.busy = false;
  action.click();
  expect(retry).toHaveBeenCalledTimes(1);
  allowed = false;
  render();
  expect(dialog.open).toBe(false);
  expect(dialog.textContent).not.toContain("Tea");
});
