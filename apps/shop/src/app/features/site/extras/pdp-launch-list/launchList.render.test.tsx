// @vitest-environment jsdom
// Join the list on a product that isn't on sale yet: the date and the time left, joining, leaving, and what everyone else
// reads while early access is open.
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const setDoc = vi.fn(async (..._a: any[]): Promise<void> => undefined);
vi.mock("firebase/firestore/lite", () => ({ doc: (_db: unknown, ...path: string[]) => ({ path: path.join("/") }), setDoc: (...a: unknown[]) => setDoc(...a) }));
vi.mock("../../../../../lib/firestoreLite", () => ({ liteDb: {}, liteFirestore: {} }));
vi.mock("../../../../../lib/authSession", () => ({ restoredUser: async () => null }));
const functionFetch = vi.fn(async (..._a: any[]) => ({ ok: true }));
vi.mock("../../../../lib/functionsBase", () => ({ functionFetch: (...a: unknown[]) => functionFetch(...a) }));

import LaunchList from "./LaunchList";
import { keepLeaveLink, listOf } from "../../launchList";

// Dates and times are held together with no-break spaces.
const words = () => el.textContent!.replace(/\u00a0/g, " ");
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const LAUNCH = Date.parse("2027-01-15T18:00:00Z"), DAY = 86400000;
const vase = (id: string, more = {}) => ({ id, title: "Tall vase", status: "published", comingSoon: true, launchAt: new Date(LAUNCH).toISOString(), ...more });
let root: Root, el: HTMLElement;
beforeEach(() => { vi.useFakeTimers(); setDoc.mockReset(); functionFetch.mockClear(); try { localStorage.clear(); } catch { /* none */ } });
afterEach(async () => { await act(async () => root.unmount()); el.remove(); vi.useRealTimers(); });
async function show(book: any, before: number, props: any = {}) {
  vi.setSystemTime(LAUNCH - before);
  el = document.body.appendChild(document.createElement("div"));
  root = createRoot(el);
  await act(async () => { root.render(h(LaunchList, { design: {}, look: {}, book, soon: "Coming soon", ...props })); });
}
const press = (words: string) => act(async () => { [...el.querySelectorAll("button")].find((b) => b.textContent === words)!.click(); });
async function join(email: string) {
  const input = el.querySelector("input")!;
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, email); input.dispatchEvent(new Event("input", { bubbles: true })); });
  await act(async () => { el.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); });
}

it("says when it's out and how long is left, and tells the page at the launch", async () => {
  const arrive = vi.fn();
  await show(vase("a"), 22 * DAY + 4 * 3600000 + 31 * 60000, { onArrive: arrive });
  expect(words()).toContain("Out Friday, January 15 at ");
  expect(el.querySelector(".fm-list-left")!.textContent).toBe("22days4hours31minutes");
  expect(arrive).not.toHaveBeenCalled();
  await act(async () => { vi.setSystemTime(LAUNCH + 1); vi.advanceTimersByTime(1000); });
  expect(arrive).toHaveBeenCalled();
});
it("joins, stays joined, and leaves with the same key", async () => {
  await show(vase("b"), 9 * DAY);
  await join("nope");
  expect(el.querySelector('[role="alert"]')!.textContent).toContain("valid email");
  await join(" Maya@Example.com ");
  const key = setDoc.mock.calls[0][1].leaveKey;
  expect(key).toMatch(/^[a-f0-9]{32}$/);
  expect(words()).toContain("You're on the listWe'll write to maya@example.com on Friday, January 15 at ");
  expect(listOf("b")).toEqual({ email: "maya@example.com", key });
  await press("Leave the list");
  expect(JSON.parse(functionFetch.mock.calls[0][1].body)).toEqual({ action: "launchLeave", bookId: "b", key });
  expect(words()).toContain("You're off the list.");
  expect(listOf("b")).toBeNull();
});
it("someone already on the list isn't offered a way out that wouldn't work", async () => {
  setDoc.mockRejectedValueOnce(Object.assign(new Error("no"), { code: "permission-denied" }));
  await show(vase("c"), 9 * DAY);
  await join("maya@example.com");
  expect(words()).toContain("You're on the list");
  expect(words()).not.toContain("Leave the list");
});
it("the link in the email brings the way out, and leaves the address", async () => {
  const key = "ab".repeat(16);
  expect(keepLeaveLink("d", `?leave=${key}&x=1`)).toBe("?x=1");
  await show(vase("d"), 9 * DAY);
  expect(words()).toContain("We'll write to you on Friday");
  expect(words()).toContain("Leave the list");
});
it("while early access is open, everyone else hears when it opens to them", async () => {
  await show(vase("e", { early: { round: "r", minutes: 1440, keep: 20, max: 2 } }), 11 * 3600000);
  expect(words()).toMatch(/^Opens to everyone (today|tomorrow) at /);
  expect(words()).toContain("We've kept 20 for ");
  expect(words()).toContain("Had an email from us? Open early access");
  expect(el.querySelector(".fm-list-left")).toBeNull();
});
it("with no date yet it can still be joined", async () => {
  await show(vase("f", { launchAt: null }), DAY);
  expect(words()).toContain("Coming soon");
  await join("maya@example.com");
  expect(words()).toContain("as soon as it's on sale");
  expect(words()).not.toContain("Add to calendar");
});
it("the Next launch part takes the next launch by itself, and is gone when there is none", async () => {
  const { LaunchSection } = await import("../../../../components/SectionComponents");
  const { MemoryRouter } = await import("react-router");
  vi.useRealTimers();
  el = document.body.appendChild(document.createElement("div"));
  root = createRoot(el);
  const soon = (id: string, days: number) => ({ id, slug: id, title: `Vase ${id}`, status: "published", comingSoon: true, launchAt: new Date(Date.now() + days * DAY).toISOString() });
  const draw = (books: any[], settings: any = {}) => act(async () => { root.render(h(MemoryRouter, null, h(LaunchSection, { settings, books }))); await new Promise((r) => setTimeout(r, 0)); });
  // The part's words are fetched on their own.
  const until = (check: () => void) => vi.waitFor(async () => { await act(async () => { await new Promise((r) => setTimeout(r, 10)); }); check(); }, { timeout: 15000 });
  await draw([soon("later", 20), soon("first", 5)], { body: "Sixty were made." });
  expect(el.querySelector("h2")!.textContent).toBe("Vase first");
  await until(() => expect(words()).toContain("Sixty were made."));
  expect(el.querySelector("form")).not.toBeNull();
  await draw([soon("later", 20), soon("first", 5)], { productSlug: "later", showSignup: false, showCountdown: false });
  expect(el.querySelector("h2")!.textContent).toBe("Vase later");
  expect(el.querySelector("form")).toBeNull();
  await draw([{ ...soon("old", 5), comingSoon: false }]);
  expect(el.innerHTML).toBe("");
}, 20000);
