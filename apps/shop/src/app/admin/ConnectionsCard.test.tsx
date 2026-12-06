// @vitest-environment jsdom
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildConnectionItems, ConnectionsCard } from "./ConnectionsCard";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
  vi.clearAllMocks();
});

describe("ConnectionsCard", () => {
  it("builds accurate connection statuses and omits shipping for services-only shops", () => {
    const items = buildConnectionItems({
      settings: {
        payments: { paypal: { connected: true } },
        domain: { host: "shop.example" },
        google: { connected: true },
        communications: { replyTo: "hello@shop.example" },
      },
      installedAppIds: new Set(["mailchimp"]),
      quickBooks: { enabled: true, connected: true, companyName: "Moth Press Ltd" },
      servicesOnly: true,
      platformCards: null,
    });

    expect(items.find((i) => i.id === "shipping")).toBeUndefined();
    expect(items.find((i) => i.id === "payments")?.statusLabel).toBe("Connected");
    expect(items.find((i) => i.id === "domain")?.statusLabel).toBe("Connected");
    expect(items.find((i) => i.id === "google")?.statusLabel).toBe("Connected");
    expect(items.find((i) => i.id === "email")?.detail).toContain("Mailchimp");
    expect(items.find((i) => i.id === "quickbooks")?.detail).toContain("Moth Press Ltd");
  });

  it("renders tiles and triggers jump callbacks", () => {
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    const onOpen = vi.fn();
    const onOpenStore = vi.fn();

    act(() => {
      root!.render(
        h(ConnectionsCard, {
          facts: {
            settings: {},
            installedAppIds: new Set(["chitchats"]),
            quickBooks: { enabled: true, connected: false },
            servicesOnly: false,
            platformCards: "stripe",
          },
          onOpen,
          onOpenStore,
        }),
      );
    });

    const text = document.body.textContent || "";
    expect(text).toContain("Your connections");
    expect(text).toContain("Chit Chats is connected");

    const storeBtn = [...document.querySelectorAll("button")].find((b) => b.textContent?.includes("Browse app store"))!;
    act(() => storeBtn.click());
    expect(onOpenStore).toHaveBeenCalledTimes(1);

    const shippingManage = document.querySelector<HTMLButtonElement>("[data-connection='shipping'] button")!;
    act(() => shippingManage.click());
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ id: "shipping", targetTab: "shipping" }));
  });
});
