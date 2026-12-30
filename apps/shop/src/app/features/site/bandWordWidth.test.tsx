// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { BandWord } from "./ColourBands";

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it("tells the page how wide the giant word really is, and again when its font arrives", async () => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  let changed = () => {};
  vi.stubGlobal("ResizeObserver", class { constructor(run: () => void) { changed = run; } observe() {} disconnect() {} });
  let width = "240px";
  vi.spyOn(window, "getComputedStyle").mockImplementation(() => ({ width, fontSize: "100px" }) as any);
  const box = document.createElement("div"), root = createRoot(box);
  await act(async () => root.render(<BandWord text="Home" design={{}} />));
  const word = box.querySelector<HTMLElement>(".fm-band-word")!;
  expect(word.style.getPropertyValue("--band-wide")).toBe("2.400");
  width = "310px";
  changed();
  expect(word.style.getPropertyValue("--band-wide")).toBe("3.100");
  await act(async () => root.unmount());
});
