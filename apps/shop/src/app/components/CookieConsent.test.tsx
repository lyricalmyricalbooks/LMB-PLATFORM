// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { CookieConsent } from "./CookieConsent";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null;
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ""; localStorage.clear(); });

it.each(["/book", "/book/cut-and-style"])("keeps room for the cookie bar below %s, never above the shop's header", async (path) => {
  const host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  await act(async () => root!.render(<MemoryRouter initialEntries={[path]}><CookieConsent /></MemoryRouter>));
  expect(host.querySelector("[data-cookie-bar]")).toBeTruthy();
  // The bar floats and the style draws nothing: anything else here would sit on top of the page.
  expect([...host.children].filter((el) => el.tagName !== "STYLE" && !el.matches("[data-cookie-bar]"))).toEqual([]);
  expect(host.querySelector(":scope > style")?.textContent).toContain("padding-bottom");
});
