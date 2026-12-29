// @vitest-environment jsdom
// "Log a cost", "New invoice" and "New collection" pressed while a form is open: typed work is asked about first.
import { act, createElement as h, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it } from "vitest";
import { handOver, useHandOver } from "./handOver";
import { useReplaceForm, useTellUnsaved, type Unsaved } from "./replaceForm";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null;
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ""; });

function Form({ unsaved, dirty }: { unsaved: Unsaved; dirty: boolean }) { useTellUnsaved(unsaved, dirty); return h("p", null, "form"); }
function Page({ dirty }: { dirty: boolean }) {
  const replace = useReplaceForm("Not saved yet.");
  const [fresh, setFresh] = useState(0);
  useHandOver("test-new", () => { void replace.mayReplace().then((ok) => { if (ok) setFresh((n) => n + 1); }); });
  return h("div", null, fresh ? h("b", null, `new ${fresh}`) : h(Form, { unsaved: replace.unsaved, dirty }), replace.node);
}
const start = (dirty: boolean) => {
  const host = document.createElement("div"); document.body.append(host);
  root = createRoot(host);
  act(() => root!.render(h(Page, { dirty })));
};
const ask = () => act(async () => { handOver("test-new", true); });
const press = (name: string) => act(async () => { [...document.querySelectorAll("button")].find((b) => b.textContent === name)!.click(); });

it("starts the new one at once when nothing was typed", async () => {
  start(false);
  await ask();
  expect(document.querySelector("b")?.textContent).toBe("new 1");
});
it("asks first when something was typed, and keeps it when the owner stays", async () => {
  start(true);
  await ask();
  expect(document.body.textContent).toContain("Leave without saving?");
  await press("Cancel");
  expect(document.querySelector("b")).toBeNull();
  await ask();
  await press("Leave without saving");
  expect(document.querySelector("b")?.textContent).toBe("new 1");
  // The form is gone, so its typed work no longer counts.
  await ask();
  expect(document.querySelector("b")?.textContent).toBe("new 2");
});
