// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import { openInFrame } from "./studioWorkflow";

it("opens another page inside the shop that is already loaded, and never moves one it may not", () => {
  document.body.innerHTML = '<div id="root"><main></main></div>';
  const scroll = vi.spyOn(window, "scrollTo").mockImplementation(() => {}), moved = vi.fn(), was = window.location.href;
  window.addEventListener("popstate", moved);
  const to = `${window.location.origin}/cart?preview=true`;
  expect(openInFrame(window, to, false)).toBe(false);
  expect(openInFrame(window, "https://other.example/cart")).toBe(false);
  expect(openInFrame(window, to)).toBe(true);
  expect([window.location.pathname, moved.mock.calls.length, window.history.state.usr.studioPage]).toEqual(["/cart", 1, true]);
  expect(openInFrame(window, to, false)).toBe(true);
  document.querySelector("#root")!.innerHTML = "";
  expect(openInFrame(window, `${window.location.origin}/`)).toBe(false);
  window.removeEventListener("popstate", moved); scroll.mockRestore(); window.history.replaceState(null, "", was);
});
