// @vitest-environment jsdom
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { FoldSection } from "./FormKit";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
});

describe("FoldSection", () => {
  it("keeps children mounted while collapsed and toggles open/hide cleanly", () => {
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);

    act(() => {
      root!.render(
        h(
          FoldSection,
          { title: "Ad tracking pixels", summary: "Optional Meta, Pinterest and TikTok ad tags." },
          h("input", { defaultValue: "pixel-123", "aria-label": "Pixel ID" }),
        ),
      );
    });

    const input = document.querySelector<HTMLInputElement>("input")!;
    expect(input.value).toBe("pixel-123");
    const body = input.parentElement!;
    expect(body.hidden).toBe(true);

    const openBtn = document.querySelector<HTMLButtonElement>("button.rp-fold-toggle")!;
    expect(openBtn.getAttribute("aria-expanded")).toBe("false");
    act(() => openBtn.click());

    expect(body.hidden).toBe(false);
    const hideBtn = document.querySelector<HTMLButtonElement>("button.rp-fold-toggle")!;
    expect(hideBtn.getAttribute("aria-expanded")).toBe("true");
    act(() => hideBtn.click());
    expect(body.hidden).toBe(true);
    expect(input.value).toBe("pixel-123");
  });
});
