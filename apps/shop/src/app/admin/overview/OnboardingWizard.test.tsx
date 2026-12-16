// @vitest-environment jsdom
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OnboardingWizard } from "./OnboardingWizard";
import { WizardCelebration } from "./WizardCelebration";
import { LATER_LABEL, WizardActions } from "./WizardActions";
import { isTourSuppressedForVisit, isWizardPaused, pauseWizard, resumeWizard } from "./firstStep";
import type { WizardStepItem } from "../openList";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
  resumeWizard();
  vi.clearAllMocks();
});

const STEPS: WizardStepItem[] = [
  { id: "offer", label: "What you offer", state: "done" },
  { id: "look", label: "Your look", state: "done" },
  { id: "bring", label: "Your books", state: "skipped" },
  { id: "payments", label: "Get paid", state: "todo" },
  { id: "final", label: "Open your shop", state: "todo" },
];

describe("OnboardingWizard and WizardCelebration", () => {
  it("renders the clickable step rail, progress count, Back button, and handles Pause/Escape", () => {
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    const onSelectStep = vi.fn();
    const onBack = vi.fn();
    const onContinue = vi.fn();
    const onLater = vi.fn();
    const onPause = vi.fn();

    act(() => {
      root!.render(
        h(
          OnboardingWizard,
          {
            shopName: "Moth Press",
            steps: STEPS,
            activeStep: "payments",
            previewUrl: "https://mothpress.example",
            onSelectStep,
            onBack,
            onPause,
          },
          h("div", null, "Payments stage body", h(WizardActions, { primary: { label: "Continue", onClick: onContinue }, later: { label: LATER_LABEL, onClick: onLater } })),
        ),
      );
    });

    const text = document.body.textContent || "";
    expect(text).toContain("Open Moth Press");
    // One count only (calmer opener): the rail's ticks, never a "2 of 5 done" pill beside them.
    expect(text).not.toContain("of 5 done");
    expect(text).toContain("Later");
    expect(text).toContain("Payments stage body");
    const previewLink = document.querySelector<HTMLAnchorElement>(".rp-wizard-head a.rp-wizard-preview");
    expect(previewLink?.getAttribute("href")).toBe("https://mothpress.example");
    expect(previewLink?.getAttribute("target")).toBe("_blank");

    // Clicking a step in the desktop rail jumps to it
    const lookBtn = document.querySelector<HTMLButtonElement>(".rp-wizard-rail [data-step='look']")!;
    act(() => lookBtn.click());
    expect(onSelectStep).toHaveBeenCalledWith("look");

    // Back button calls onBack
    const backBtn = [...document.querySelectorAll("button")].find((b) => b.textContent?.trim() === "Back")!;
    act(() => backBtn.click());
    expect(onBack).toHaveBeenCalledTimes(1);

    // The step's buttons sit in the footer's one action bar, beside Back
    const foot = document.querySelector(".rp-wizard-foot")!;
    expect([...foot.querySelectorAll("button")].map((b) => b.textContent?.trim())).toEqual(["Back", "Do this later", "Continue"]);
    act(() => [...foot.querySelectorAll("button")].find((b) => b.textContent?.trim() === "Continue")!.click());
    expect(onContinue).toHaveBeenCalledTimes(1);
    act(() => [...foot.querySelectorAll("button")].find((b) => b.textContent?.trim() === "Do this later")!.click());
    expect(onLater).toHaveBeenCalledTimes(1);

    // The ✕ closes and keeps the owner's place (no separate Pause button)
    expect([...document.querySelectorAll("button")].some((b) => b.textContent?.trim() === "Pause for now")).toBe(false);
    act(() => document.querySelector<HTMLButtonElement>("[aria-label='Close, we keep your place']")!.click());
    expect(onPause).toHaveBeenCalledTimes(1);
  });

  it("persists pause state in sessionStorage and clears on resume", () => {
    expect(isWizardPaused()).toBe(false);
    pauseWizard();
    expect(isWizardPaused()).toBe(true);
    resumeWizard();
    expect(isWizardPaused()).toBe(false);
  });

  it("WizardCelebration suppresses the auto-tour on Continue to Home", () => {
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    const onDone = vi.fn();
    act(() => {
      root!.render(
        h(WizardCelebration, {
          address: "https://mothpress.example",
          shopName: "Moth Press",
          onDone,
        }),
      );
    });
    expect(document.body.textContent).toContain("Moth Press is open!");
    expect(document.body.textContent).toContain("mothpress.example");
    const goBtn = [...document.querySelectorAll("button")].find((b) => b.textContent?.trim() === "Continue to Home")!;
    act(() => goBtn.click());
    expect(isTourSuppressedForVisit()).toBe(true);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it("shares only the public address and routes mixed owners to their calendar", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    const onDone = vi.fn(), onOpen = vi.fn();
    act(() => root!.render(h(WizardCelebration, { address: "https://shop.example/?preview=true#private", mixed: true, onOpen, onDone })));
    const button = (label: string) => [...host.querySelectorAll("button")].find(b => b.textContent?.trim() === label);
    expect(host.textContent).not.toContain("preview=true");
    expect(button("View orders")).toBeDefined();
    await act(async () => { button("Create QR code")!.click(); await vi.dynamicImportSettled(); });
    expect(host.querySelector("a[download]")?.getAttribute("href")).toMatch(/^data:image\/gif;base64,/);
    act(() => button("Français")!.click());
    act(() => button("Ouvrir le calendrier")!.click());
    expect(onOpen).toHaveBeenCalledWith("bookings");
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it("omits order and sharing actions for a service shop without a usable address", () => {
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    act(() => root!.render(h(WizardCelebration, { address: "", services: true, onOpen: vi.fn(), onDone: vi.fn() })));
    expect(host.textContent).toContain("Open calendar");
    expect(host.textContent).not.toMatch(/View orders|Copy link|Visit your shop/);
  });
});
