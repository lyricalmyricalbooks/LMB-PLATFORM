// @vitest-environment jsdom
// Shorter forms: the fields most people leave alone wait behind one button (docs/agent-notes/admin/2026-12-29-shorter-forms.md).
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it } from "vitest";
import { FormMore } from "./FormKit";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null;
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ""; });
const draw = (openWhen: boolean) => {
  if (!root) { const host = document.createElement("div"); document.body.append(host); root = createRoot(host); }
  act(() => root!.render(<FormMore label="Add a note" now="INV-1" openWhen={openWhen}><input aria-label="Note" /></FormMore>));
};
const field = () => document.querySelector("input");

it("says what the closed fields hold, then opens them with the cursor in the first", () => {
  draw(false);
  expect(field()).toBeNull();
  expect(document.body.textContent).toContain("INV-1");
  act(() => document.querySelector("button")!.click());
  expect(document.activeElement).toBe(field());
});
it("opens by itself when something inside needs seeing, leaves the cursor alone, and stays open", () => {
  draw(false);
  draw(true);
  expect(field()).not.toBeNull();
  expect(document.activeElement).toBe(document.body);
  draw(false);
  expect(field()).not.toBeNull();
});
