// @vitest-environment jsdom
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DesignHome } from "./DesignHome";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const publishDesignMock = vi.fn().mockResolvedValue(2);
const openWorkspaceMock = vi.fn();

vi.mock("./api", () => ({
  adminApi: {
    getDefaultSettings: () => ({
      design: {
        themeBase: { id: "atlas", name: "Atlas" },
        tokens: { bg: "#ffffff" },
      },
    }),
    getPages: () => Promise.resolve([]),
  },
}));

vi.mock("./themeStore", () => ({
  openWorkspace: (...args: any[]) => openWorkspaceMock(...args),
  publishDesign: (...args: any[]) => publishDesignMock(...args),
}));

vi.mock("./WebsitePicker", () => ({
  WebsitePicker: () => h("div", { "data-testid": "website-picker-stub" }),
}));

vi.mock("./RedirectsCard", () => ({
  RedirectsCard: () => h("div", { "data-testid": "redirects-stub" }),
}));

let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
  vi.clearAllMocks();
});

async function flush() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

describe("DesignHome", () => {
  it("shows What's changing card with expandable diffs and 1-click Publish now", async () => {
    openWorkspaceMock.mockResolvedValue({
      rev: 1,
      savedThemes: [],
      draft: {
        themeBase: { id: "atlas", name: "Atlas" },
        tokens: { bg: "#faf8f5" },
      },
    });

    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);

    await act(async () => {
      root!.render(
        h(DesignHome, {
          settings: {
            designPublishedAt: "2026-11-06T12:00:00Z",
            design: {
              themeBase: { id: "atlas", name: "Atlas" },
              tokens: { bg: "#ffffff" },
            },
          },
          onOpenStudio: vi.fn(),
          onViewSite: vi.fn(),
        }),
      );
    });
    await flush();

    const card = document.querySelector("[data-testid='whats-changing']");
    expect(card).not.toBeNull();
    // The changes tile carries the next step: Publish now and See what changed (calmer admin plan).
    expect(card?.textContent).toContain("See what changed");

    const showBtn = Array.from(document.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("See what changed"),
    );
    expect(showBtn).toBeDefined();
    act(() => {
      showBtn!.click();
    });
    expect(card?.textContent).toContain("Hide what changed");
    expect(document.querySelector("#design-changes")).not.toBeNull();

    const publishBtn = Array.from(document.querySelectorAll("button")).find((b) =>
      b.textContent === "Publish now",
    );
    expect(publishBtn).toBeDefined();
    act(() => {
      publishBtn!.click();
    });

    const confirmBtn = Array.from(document.querySelectorAll("[role='dialog'] button")).find(
      (b) => b.textContent === "Publish now",
    );
    expect(confirmBtn).toBeDefined();
    await act(async () => {
      confirmBtn!.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(publishDesignMock).toHaveBeenCalledTimes(1);
    expect(document.querySelector("[data-testid='whats-changing']")).toBeNull();
  });

  it("hides What's changing when draft matches live", async () => {
    openWorkspaceMock.mockResolvedValue({
      rev: 1,
      savedThemes: [],
      draft: {
        themeBase: { id: "atlas", name: "Atlas" },
        tokens: { bg: "#ffffff" },
      },
    });

    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);

    await act(async () => {
      root!.render(
        h(DesignHome, {
          settings: {
            design: {
              themeBase: { id: "atlas", name: "Atlas" },
              tokens: { bg: "#ffffff" },
            },
          },
          onOpenStudio: vi.fn(),
          onViewSite: vi.fn(),
        }),
      );
    });
    await flush();

    expect(document.querySelector("[data-testid='whats-changing']")).toBeNull();
    expect(document.body.textContent).toContain("Everything is live");
  });
});
