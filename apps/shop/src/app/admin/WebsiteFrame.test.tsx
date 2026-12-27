// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WebsiteFrame } from "./WebsiteFrame";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
afterEach(async () => {
  await act(async () => { root?.unmount(); });
  root = null;
  document.body.innerHTML = "";
});

describe("WebsiteFrame", () => {
  it("renders browser chrome with address, Back/Start disabled initially, role=group screen toggle, and Expand", async () => {
    const box = document.createElement("div");
    document.body.append(box);
    root = createRoot(box);
    await act(async () => {
      root!.render(
        <WebsiteFrame
          title="Test Goods"
          state={{ type: "STUDIO_PREVIEW_STATE" }}
          address="lmb-test-goods.web.app"
          defaultDevice="desktop"
        />,
      );
    });

    const frame = box.querySelector("[data-website-frame]")!;
    expect(frame.getAttribute("data-device")).toBe("desktop");
    expect(box.querySelector(".rp-wf-url")?.textContent).toBe("lmb-test-goods.web.app");
    expect(box.querySelector<HTMLButtonElement>('button[aria-label="Back"]')?.disabled).toBe(true);
    expect(box.querySelector<HTMLButtonElement>('button[aria-label="Start page"]')?.disabled).toBe(true);
    // Must use role="group" with aria-pressed, never role="radio" (preserves DesignHome colour swatch queries).
    expect(box.querySelectorAll('[role="radio"]').length).toBe(0);
    expect(box.querySelector('[role="group"][aria-label="Screen size"]')).not.toBeNull();
    expect(box.querySelector('button[aria-label="Open larger preview"]')).not.toBeNull();
  });

  it("switches between Computer and Phone without role=radio, and supports compact mode", async () => {
    const onDeviceChange = vi.fn();
    const box = document.createElement("div");
    document.body.append(box);
    root = createRoot(box);
    await act(async () => {
      root!.render(
        <WebsiteFrame
          title="Demo Shop"
          state={{ type: "STUDIO_PREVIEW_STATE" }}
          address="demo.example"
          defaultDevice="desktop"
          onDeviceChange={onDeviceChange}
        />,
      );
    });

    await act(async () => {
      box.querySelector<HTMLButtonElement>('button[aria-label="Phone"]')!.click();
    });
    expect(onDeviceChange).toHaveBeenCalledWith("phone");
    expect(box.querySelector("[data-website-frame]")?.getAttribute("data-device")).toBe("phone");
    expect(box.querySelector('.rp-wf-body[data-device="phone"] .rp-wf-phone-shell')).not.toBeNull();

    await act(async () => {
      root!.render(
        <WebsiteFrame
          title="Demo Shop"
          state={{ type: "STUDIO_PREVIEW_STATE" }}
          address="demo.example"
          compact
          showDeviceSwitch={false}
          locked={false}
          status="Not yet"
        />,
      );
    });
    expect(box.querySelector("[data-website-frame]")?.hasAttribute("data-compact")).toBe(true);
    expect(box.querySelector(".rp-wf-devices")).toBeNull();
    expect(box.querySelector(".rp-wf-url em")?.textContent).toBe("Not yet");
  });

  it("opens a native dialog on Expand and calls custom onExpand when provided", async () => {
    const box = document.createElement("div");
    document.body.append(box);
    root = createRoot(box);

    const onExpand = vi.fn();
    await act(async () => {
      root!.render(
        <WebsiteFrame
          title="Mix Shop"
          state={{ type: "STUDIO_PREVIEW_STATE" }}
          address="mix.example"
          onExpand={onExpand}
        />,
      );
    });
    await act(async () => {
      box.querySelector<HTMLButtonElement>('button[aria-label="Open larger preview"]')!.click();
    });
    expect(onExpand).toHaveBeenCalledTimes(1);

    // Without custom onExpand, renders native <dialog>
    await act(async () => {
      root!.render(
        <WebsiteFrame
          title="Own Shop"
          state={{ type: "STUDIO_PREVIEW_STATE" }}
          address="own.example"
          defaultDevice="desktop"
        />,
      );
    });
    await act(async () => {
      box.querySelector<HTMLButtonElement>('button[aria-label="Open larger preview"]')!.click();
    });
    const dialog = document.body.querySelector("dialog.rp-wf-dialog");
    expect(dialog).not.toBeNull();
    expect(dialog!.getAttribute("aria-label")).toBe("Own Shop preview");
    expect(dialog!.querySelector(".rp-wf-dialog-head")).toBeNull();
    expect(dialog!.querySelectorAll(".rp-wf-bar")).toHaveLength(1);
    expect(dialog!.querySelector('.rp-wf-bar button[aria-label="Close preview"]')).not.toBeNull();

    const onClose = vi.fn();
    await act(async () => {
      root!.render(
        <WebsiteFrame
          title="Closable Shop"
          state={{ type: "STUDIO_PREVIEW_STATE" }}
          address="close.example"
          onClose={onClose}
        />,
      );
    });
    await act(async () => {
      box.querySelector<HTMLButtonElement>('.rp-wf-bar button[aria-label="Close preview"]')!.click();
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("never renders inert or tabIndex=-1 on the preview iframe", async () => {
    const origClientW = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientWidth");
    const origClientH = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientHeight");
    Object.defineProperty(HTMLElement.prototype, "clientWidth", { configurable: true, get: () => 460 });
    Object.defineProperty(HTMLElement.prototype, "clientHeight", { configurable: true, get: () => 360 });
    try {
      const box = document.createElement("div");
      document.body.append(box);
      root = createRoot(box);
      await act(async () => {
        root!.render(
          <WebsiteFrame
            title="Scrollable Shop"
            state={{ type: "STUDIO_PREVIEW_STATE" }}
            address="scroll.example"
            defaultDevice="desktop"
          />,
        );
      });
      const iframe = box.querySelector("iframe")!;
      expect(iframe).not.toBeNull();
      expect(iframe.hasAttribute("inert")).toBe(false);
      expect(iframe.getAttribute("tabindex")).toBeNull();
      // Even at 460px container width, desktop MUST stay 1280px wide (never blows up 390px mobile!).
      expect(iframe.style.width).toBe("1280px");
    } finally {
      if (origClientW) Object.defineProperty(HTMLElement.prototype, "clientWidth", origClientW);
      if (origClientH) Object.defineProperty(HTMLElement.prototype, "clientHeight", origClientH);
    }
  });
});
