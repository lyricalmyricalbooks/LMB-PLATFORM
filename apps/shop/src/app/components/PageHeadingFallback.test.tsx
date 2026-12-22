// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { PageHeadingFallback } from "./PageHeadingFallback";

it("names a page with no main heading, and steps aside when one arrives", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const store = document.createElement("div");
  store.setAttribute("data-fm-store", "");
  document.body.appendChild(store);
  const el = store.appendChild(document.createElement("div"));
  const root = createRoot(el);
  await act(async () => root.render(<PageHeadingFallback text="Moth Press" watch="home" />));
  expect(store.querySelector("h1")?.textContent).toBe("Moth Press");
  await act(async () => { store.appendChild(document.createElement("h1")).textContent = "Welcome"; await Promise.resolve(); });
  await vi.waitFor(() => expect(store.querySelectorAll("h1")).toHaveLength(1));
  expect(store.querySelector("h1")?.textContent).toBe("Welcome");
  await act(async () => root.unmount());
});
