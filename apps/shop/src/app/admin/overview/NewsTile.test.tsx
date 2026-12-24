// @vitest-environment jsdom
// News from Colophon on Home: seen once, closed for good, its button opens the page it names, and nothing is read for a
// shop with nothing to show.
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { platformMessagesSource } from "../platformMessagesApi";
import { NewsTile } from "./NewsTile";

vi.mock("../../../lib/firebase", () => ({ db: {} }));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null;
let raw: unknown = null;
let kept: Record<string, unknown> | null = null;
const noted: string[] = [];
const message = (id: string, card: Record<string, unknown>) => ({ id, words: "It arrives by itself.", level: "info", startsAt: "2020-01-01T00:00:00Z", endsAt: "2999-01-01T00:00:00Z", card: { kind: "news", tint: "sky", title: "Gift cards by email", ...card } });

beforeEach(() => {
  localStorage.clear(); noted.length = 0; kept = null; raw = null;
  platformMessagesSource.watch = (next) => { next(raw); return () => {}; };
  platformMessagesSource.readNews = vi.fn(async () => kept);
  platformMessagesSource.noteNews = async (what, id) => { noted.push(`${what} ${id}`); };
});
afterEach(() => { act(() => root?.unmount()); document.body.innerHTML = ""; });
async function show(enabled = true) {
  const onOpen = vi.fn();
  const host = document.body.appendChild(document.createElement("div"));
  await act(async () => { root = createRoot(host); root.render(h(NewsTile, { enabled, onOpen })); });
  const press = (words: string) => act(async () => { [...host.querySelectorAll("button")].find((b) => b.textContent === words)!.click(); });
  return { host, onOpen, press };
}

it("shows it, counts it as seen, opens its page and stays closed", async () => {
  raw = { messages: [message("a", { button: { words: "Try it", tab: "giftCards" } })] };
  const { host, onOpen, press } = await show();
  expect(host.textContent).toContain("Gift cards by email");
  await press("Try it");
  expect(onOpen).toHaveBeenCalledWith("giftCards");
  await press("Close");
  expect(host.textContent).toBe("");
  expect(noted).toEqual(["seen a", "pressed a", "closed a"]);
});
it("doesn't show what the shop closed before, or count it twice", async () => {
  raw = { messages: [message("a", {}), message("b", {})] };
  kept = { closed: { a: "2026-12-24" }, seen: { b: "2026-12-24" } };
  await show();
  expect(noted).toEqual([]);
});
it("reads and shows nothing on a support visit, or with only plain messages", async () => {
  raw = { messages: [message("a", {})] };
  expect((await show(false)).host.textContent).toBe("");
  raw = { messages: [{ ...message("a", {}), card: undefined }] };
  expect((await show()).host.textContent).toBe("");
  expect(platformMessagesSource.readNews).not.toHaveBeenCalled();
});
it("a congratulations card says what happened, the owner's line, and can be saved", async () => {
  raw = { messages: [message("c", { kind: "congrats", title: "100 orders", story: "The 100th order came in on Saturday.", line: "Lovely to see." })] };
  const { host } = await show();
  for (const words of ["100 orders", "on Saturday", "Lovely to see.", "Save the picture"]) expect(host.textContent).toContain(words);
});
