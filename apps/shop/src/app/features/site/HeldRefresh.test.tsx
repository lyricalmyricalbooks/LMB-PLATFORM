// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, test, vi } from "vitest";
import { HeldRefresh } from "./HeldRefresh";

test("recovers from a failed check, pauses after eight and resumes on demand", async () => {
  vi.useFakeTimers();
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement("div");
  const root = createRoot(host);
  const load = vi.fn().mockResolvedValueOnce(false).mockResolvedValue(true);
  const tick = () => act(async () => { await vi.advanceTimersByTimeAsync(4000); });
  try {
    act(() => root.render(<HeldRefresh load={load} c={key => key} />));
    await tick();
    expect(host.textContent).toContain("bookTimeHeldOffline");
    for (let i = 0; i < 8; i++) await tick();
    expect(load).toHaveBeenCalledTimes(8);
    expect(host.textContent).toContain("bookTimeHeldPaused");
    await act(async () => host.querySelector("button")!.click());
    await tick();
    expect(load).toHaveBeenCalledTimes(10);
  } finally {
    act(() => root.unmount());
    vi.useRealTimers();
  }
});
