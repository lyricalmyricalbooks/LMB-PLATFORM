// @vitest-environment jsdom
import { act, createElement as h } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { sectionStyleFields } from "./sectionStyleSchema";
import { SectionStyleRow } from "./StudioSectionStyle";
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

// A website whose buttons are in capitals had a switch here that read "off", changed nothing, and couldn't turn them off.
it("a part's buttons follow the website, or are in capitals, or as typed, and an older part reads as capitals", async () => {
  const field = sectionStyleFields().find(f => f.key === "btnUppercase")!, patches: any[] = [];
  const el = document.createElement("div"); document.body.appendChild(el); const root = createRoot(el);
  const draw = (settings: any) => act(async () => root.render(h(SectionStyleRow, { field, settings, onPatch: (p: any) => patches.push(p) })));
  const on = () => [...el.querySelectorAll("[aria-pressed=true],[aria-checked=true]")].map(b => b.textContent);
  await draw({}); expect(on()).toEqual(["Automatic"]);
  await draw({ btnUppercase: true }); expect(on()).toEqual(["CAPITALS"]);
  await act(async () => { ([...el.querySelectorAll("button")].find(b => b.textContent === "As typed") as HTMLElement).click(); });
  expect(patches).toEqual([{ btnUppercase: "none" }]);
  await act(async () => root.unmount());
});
