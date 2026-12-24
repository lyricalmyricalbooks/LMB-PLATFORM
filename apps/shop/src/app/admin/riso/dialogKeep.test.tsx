// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Dialog, PrimaryButton, SearchField, TextField } from "./components";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null;
const cleanup = () => { act(() => root?.unmount()); root = null; document.body.innerHTML = ""; };
afterEach(cleanup);
const open = (props: object = {}) => {
  const onClose = vi.fn();
  const host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  act(() => root!.render(<Dialog open onClose={onClose} title="New thing" footer={<PrimaryButton>Save</PrimaryButton>} {...props}><TextField label="Name" id="t-name" defaultValue="" /><SearchField label="Find" id="t-find" defaultValue="" onChange={() => {}} /></Dialog>));
  return onClose;
};
const type = (label: string, value: string) => act(() => {
  const el = document.querySelector<HTMLInputElement>(label === "Name" ? "#t-name" : 'input[type="search"]')!;
  el.focus(); el.value = value; el.dispatchEvent(new Event("input", { bubbles: true }));
});
const press = (name: string) => act(() => [...document.querySelectorAll("button")].find((b) => b.textContent === name)!.click());
const escape = () => act(() => { (document.activeElement || document.body).dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); });

describe("a window with something typed in it", () => {
  it("asks before an outside press or Escape throws it away", () => {
    const onClose = open();
    type("Name", "Ada");
    escape();
    expect(onClose).not.toHaveBeenCalled();
    press("Keep going");
    expect(document.body.textContent).not.toContain("You haven't saved this yet.");
    escape();
    press("Throw it away");
    expect(onClose).toHaveBeenCalledTimes(1);
  });
  it("closes at once when nothing was typed, only searched, or already saved", () => {
    const untouched = open(); escape(); expect(untouched).toHaveBeenCalled(); cleanup();
    const searched = open(); type("Find", "Ada"); escape(); expect(searched).toHaveBeenCalled(); cleanup();
    const saved = open(); type("Name", "Ada"); press("Save"); escape(); expect(saved).toHaveBeenCalled();
  });
  it("asks when the window says something is picked, and never when it saves by itself", () => {
    const picked = open({ unsaved: true }); escape(); expect(picked).not.toHaveBeenCalled(); cleanup();
    const auto = open({ savesItself: true }); type("Name", "Ada"); escape(); expect(auto).toHaveBeenCalled();
  });
});
