// @vitest-environment jsdom
// Launch countdown (Studio › Style › Book page › showPdpLaunchCountdown, on unless turned off): a Coming soon product
// with a launch time counts down every second, then tells the page it has launched.
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import LaunchCountdownText from "./LaunchCountdownText";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const LAUNCH = Date.parse("2026-12-10T15:00:00Z");
const book = { comingSoon: true, launchAt: "2026-12-10T15:00:00.000Z" };

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

async function show(look: any, nowMs: number, onArrive = () => {}) {
  vi.setSystemTime(nowMs);
  const el = document.createElement("div");
  document.body.appendChild(el);
  const root: Root = createRoot(el);
  await act(async () => { root.render(h(LaunchCountdownText, { book, fallback: "Coming soon", design: {}, look, onArrive })); });
  return { el, done: async () => { await act(async () => root.unmount()); el.remove(); } };
}

it("counts down by default", async () => {
  const { el, done } = await show({}, LAUNCH - (86400 + 3600 + 60 + 5) * 1000);
  expect(el.textContent).toBe("Out in 1d 1h 1m");
  await done();
});

it("shows seconds in the last hour and tells the page at the launch", async () => {
  const arrive = vi.fn();
  const { el, done } = await show({}, LAUNCH - 65_000, arrive);
  expect(el.textContent).toBe("Out in 1m 5s");
  await act(async () => { vi.advanceTimersByTime(66_000); });
  expect(el.textContent).toBe("Coming soon");
  expect(arrive).toHaveBeenCalled();
  await done();
});

it("keeps the usual words when the switch is off", async () => {
  const { el, done } = await show({ showPdpLaunchCountdown: false }, LAUNCH - 65_000);
  expect(el.textContent).toBe("Coming soon");
  await done();
});
