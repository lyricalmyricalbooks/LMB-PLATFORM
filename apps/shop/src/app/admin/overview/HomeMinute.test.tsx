// @vitest-environment jsdom
// "When you have a minute": one small tile for everything that can wait, each row opening what it names.
import { act, createElement as h } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";

const notNow = vi.fn();
vi.mock("../TwoStepReminder", () => ({ useTwoStepDue: () => ({ due: true, notNow }) }));
vi.mock("../googleConnect", () => ({ useGoogleConnect: (on: boolean) => ({ mode: "platform", status: on ? { enabled: true, connected: false } : null }) }));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const { MinuteTile, useMinuteRows } = await import("./HomeMinute");

const onTidy = vi.fn();
function Probe({ google }: { google: boolean }) {
  const tidy = ["A draft", "No policies", "No emails"].map((label, i) => ({ id: String(i), label, detail: "" })) as any;
  return h(MinuteTile, { slot: () => {}, rows: useMinuteRows({ plan: null, google, tidy, onTidy }) });
}

it("lists two-step sign-in, Google and Tidy up, and each opens its own place", async () => {
  const host = document.createElement("div"); document.body.append(host);
  const root = createRoot(host);
  await act(async () => root.render(h(Probe, { google: true })));
  const row = (words: string) => [...host.querySelectorAll<HTMLButtonElement>("button.rp-hr-main")].find((b) => b.textContent!.includes(words))!;
  await act(async () => row("Turn on two-step sign-in").click());
  expect(window.location.hash).toBe("#settings/security");
  await act(async () => row("Connect Google").click());
  expect(window.location.hash).toBe("#settings/google");
  expect(row("Tidy up 3 small things").textContent).toContain("A draft, No policies and 1 more");
  await act(async () => row("Tidy up").click());
  expect(onTidy).toHaveBeenCalled();
  await act(async () => host.querySelector<HTMLButtonElement>('button[aria-label="More for two-step sign-in"]')!.click());
  await act(async () => [...document.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')].find((b) => b.textContent === "Not now")!.click());
  expect(notNow).toHaveBeenCalled();
  // Google waits while something else comes first.
  await act(async () => root.render(h(Probe, { google: false })));
  expect(host.textContent).not.toContain("Connect Google");
  await act(async () => root.unmount());
});
