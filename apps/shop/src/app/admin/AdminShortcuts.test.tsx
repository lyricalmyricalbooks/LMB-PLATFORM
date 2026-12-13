// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { AdminShortcuts } from "./AdminShortcuts";

it("navigates to available pages, respects editing and modal focus, and lists only available shortcuts", async () => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.body.appendChild(document.createElement("div"));
  const root = createRoot(host);
  const onNavigate = vi.fn();
  const key = (value: string, target: EventTarget = window) => target.dispatchEvent(new KeyboardEvent("keydown", { key: value, bubbles: true }));
  try {
    await act(async () => root.render(createElement(AdminShortcuts, { pages: ["orders", "design"], appearance: "light", onNavigate })));
    key("g"); key("s");
    expect(onNavigate).toHaveBeenCalledWith("design");
    key("g"); key("b");
    const input = document.body.appendChild(document.createElement("input"));
    key("g", input); key("o", input);
    input.setAttribute("aria-modal", "true");
    key("g"); key("o");
    input.remove();
    expect(onNavigate).toHaveBeenCalledTimes(1);
    await act(async () => { key("?"); });
    expect(document.body.textContent).toContain("Keyboard shortcuts");
    expect(document.body.textContent).toContain("Go to Orders");
    expect(document.body.textContent).not.toContain("Go to Bookings");
    key("g"); key("o");
    expect(onNavigate).toHaveBeenCalledTimes(1);
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});
