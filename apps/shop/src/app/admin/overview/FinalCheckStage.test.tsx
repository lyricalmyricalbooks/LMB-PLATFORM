// @vitest-environment jsdom
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReadinessItem } from "../launchReadiness";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const { FinalCheckStage } = await import("./FinalCheckStage");
const { resetOpenerFrench } = await import("./openerShop");

let root: Root | null = null;
afterEach(() => { resetOpenerFrench(); act(() => root?.unmount()); root = null; document.body.innerHTML = ""; vi.clearAllMocks(); });
const flush = async () => { for (let i = 0; i < 12; i++) await act(async () => { await new Promise(r => setTimeout(r, 0)); }); };
const text = () => document.body.textContent || "";
const button = (label: string) => [...document.querySelectorAll("button")].find(b => b.textContent?.trim() === label) as HTMLButtonElement | undefined;
const item = (over: Partial<ReadinessItem>): ReadinessItem => ({ id: "x", label: "Payments", detail: "Connect your card account", status: "block", tab: "payments", action: "Open Payments", ...over });

async function mount(props: any) {
  const host = document.createElement("div"); document.body.append(host);
  root = createRoot(host);
  const base = { readiness: [], onOpenShop: vi.fn(async () => true), onDone: vi.fn(async () => {}), onFinishLater: vi.fn() };
  act(() => root!.render(h(FinalCheckStage, { ...base, ...props })));
  await flush();
  return { ...base, ...props };
}

describe("Get started, step 8: the final check and open (plan 17.13)", () => {
  it("names what is still missing in plain words, and does not open", async () => {
    await mount({ readiness: [item({ label: "Get paid", detail: "Connect your card account" }), item({ id: "y", label: "Shipping", status: "ok" })] });
    expect(text()).toContain("One thing left");
    expect(text()).toContain("Get paid");
    expect(button("Open my shop")!.disabled).toBe(true);
    expect(text()).not.toContain("Shipping");
  });

  it("recommends a practice order, and never requires one", async () => {
    await mount({ readiness: [] });
    expect(text()).toContain("Your shop is ready");
    expect(button("Try a practice order")).toBeDefined();
    expect(button("Open my shop")!.disabled).toBe(false);
  });

  it("with nothing missing, opening the shop records the step as opened", async () => {
    const props = await mount({ readiness: [item({ status: "ok" })] });
    await act(async () => { button("Open my shop")!.click(); });
    await flush();
    expect(props.onOpenShop).toHaveBeenCalledTimes(1);
    expect(props.onDone).toHaveBeenCalledWith({ at: expect.any(String), opened: true });
  });

  it("if the shop can't be opened, the step stays open with a plain message", async () => {
    const props = await mount({ readiness: [], onOpenShop: vi.fn(async () => false) });
    await act(async () => { button("Open my shop")!.click(); });
    await flush();
    expect(document.querySelector("[role=alert]")).not.toBeNull();
    expect(props.onDone).not.toHaveBeenCalled();
  });

  it("if the shop opened but the step couldn't be saved, it says the shop is open and a retry doesn't open it again", async () => {
    const onDone = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValue(undefined);
    const props = await mount({ readiness: [], onDone });
    await act(async () => { button("Open my shop")!.click(); });
    await flush();
    expect(text()).toContain("Your shop is open");
    expect(text()).not.toContain("couldn't be opened");
    await act(async () => { button("Save progress")!.click(); });
    await flush();
    expect(props.onOpenShop).toHaveBeenCalledTimes(1);
    expect(onDone).toHaveBeenCalledTimes(2);
  });

  it("finish later records nothing and hands back to the setup guide", async () => {
    const props = await mount({ readiness: [item({})] });
    await act(async () => { button("Do this later")!.click(); });
    await flush();
    expect(props.onFinishLater).toHaveBeenCalledTimes(1);
    expect(props.onDone).not.toHaveBeenCalled();
  });

  it("recommends two-step sign-in and backup codes first, without stopping the shop opening", async () => {
    const props = await mount({ readiness: [item({ id: "sign-in", label: "No backup codes saved", detail: "Make them in Settings › Security.", status: "warn", tab: "security", action: "Open Security" })], onOpen: vi.fn() });
    expect(document.querySelector("[aria-label='Worth doing first']")).not.toBeNull();
    expect(text()).toContain("No backup codes saved");
    expect(button("Open my shop")!.disabled).toBe(false);
    act(() => button("Open Security")!.click());
    expect(props.onOpen).toHaveBeenCalledWith("security");
  });

  it("names the common blockers in plain words, with a button for each that says what happens and stays in the opener", async () => {
    const onJumpStep = vi.fn();
    await mount({
      readiness: [
        item({ id: "payments", label: "No payment method is enabled", detail: "Customers cannot complete checkout" }),
        item({ id: "shipping", label: "No shipping profile exists", tab: "shipping", action: "Open Shipping" }),
      ],
      onJumpStep, platform: "stripe",
    });
    expect(text()).toContain("Turn on card payments");
    expect(text()).toContain("Set your delivery prices");
    expect(text()).not.toContain("No payment method is enabled");
    expect(text()).toContain("2 things left");
    act(() => button("Set prices")!.click());
    expect(onJumpStep).toHaveBeenCalledWith("shipping");
    // Only the first one is black: Open my shop is still waiting.
    expect(button("Set up payments")!.className).not.toBe(button("Set prices")!.className);
    expect(text()).not.toContain("Go to step");
  });

  it("jumps directly to the matching wizard step for wizard-covered blockers, and falls back to onOpen for others", async () => {
    const onJumpStep = vi.fn();
    const onOpen = vi.fn();
    await mount({
      readiness: [
        item({ id: "books", label: "No published books", tab: "catalog", action: "Open Books" }),
        item({ id: "shipping", label: "No shipping rates", tab: "shipping", action: "Open Shipping" }),
        item({ id: "sign-in", label: "No backup codes saved", status: "warn", tab: "security", action: "Open Security" }),
      ],
      onJumpStep,
      onOpen,
      platform: "stripe",
    });
    act(() => button("Add a book")!.click());
    expect(onJumpStep).toHaveBeenCalledWith("bring");
    act(() => button("Set prices")!.click());
    expect(onJumpStep).toHaveBeenCalledWith("shipping");
    act(() => button("Open Security")!.click());
    expect(onOpen).toHaveBeenCalledWith("security");
  });
});

describe("Practice before opening", () => {
  it("lets service owners simulate, change and cancel without opening or sending an order", async () => {
    const { cleanBookingSettings, cleanService } = await import("../../../shared/bookingTimes");
    const settings = cleanBookingSettings({ minNoticeHours: 0, hours: Array(7).fill([{ start: "08:00", end: "18:00" }]) });
    const service = cleanService({ name: "Consultation", minutes: 45, priceMinor: 6000, payment: "deposit", depositMinor: 1500 }, "visit");
    vi.doMock("../bookingsApi", () => ({ readBookingSetup: async () => ({ settings, services: [service] }) }));
    try {
      const props = await mount({ services: true });
      expect(button("Try a practice order")).toBeUndefined();
      await act(async () => button("Français")!.click());
      await act(async () => button("Essayer une réservation")!.click());
      await flush();
      expect(text()).toContain("Consultation");
      expect(text()).toContain("15,00");
      expect(text()).toContain("45,00");
      await act(async () => button("Simuler la réservation")!.click());
      expect(text()).toContain("Réservation d’essai confirmée");
      await act(async () => button("Changer l’heure")!.click());
      const times = [...document.querySelectorAll("select")].at(-1)!;
      await act(async () => { times.selectedIndex = 1; times.dispatchEvent(new Event("change", { bubbles: true })); });
      await act(async () => button("Simuler la réservation")!.click());
      await act(async () => button("Annuler la réservation d’essai")!.click());
      expect(text()).toContain("Réservation d’essai annulée");
      expect(props.onOpenShop).not.toHaveBeenCalled();
      expect(props.onDone).not.toHaveBeenCalled();
    } finally { vi.doUnmock("../bookingsApi"); }
  });

  it("offers both rehearsals to mixed shops", async () => {
    await mount({ mixed: true });
    expect(button("Try a booking")).toBeDefined();
    expect(button("Try a practice order")).toBeDefined();
  });
});
