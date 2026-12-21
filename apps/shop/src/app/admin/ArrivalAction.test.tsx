// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { ArrivalAction } from "./ArrivalAction";
import { checkInBooking } from "./bookingsApi";

vi.mock("./bookingsApi", () => ({ checkInBooking: vi.fn() }));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

it("confirms a single check-in against the displayed visit and waits for live attendance", async () => {
  const host = document.createElement("div");
  const root = createRoot(host);
  const result = vi.fn();
  vi.mocked(checkInBooking).mockResolvedValueOnce({ ok: true, booking: { id: "a", checkedInAt: "time" } } as any);
  act(() => root.render(<ArrivalAction id="a" name="Jo" start="visit" checkedAt={null} fr currentDay={() => true} onResult={result} />));
  const click = () => host.querySelector("button")!.click();
  act(click);
  expect(checkInBooking).not.toHaveBeenCalled();
  expect(host.textContent).toContain("Confirmer");
  await act(async () => { click(); click(); });
  expect(checkInBooking).toHaveBeenCalledExactlyOnceWith({ id: "a", value: true, expectedStart: "visit", expectedArrival: null });
  expect(result).toHaveBeenCalledWith("Jo · Présence enregistrée");
  expect(host.textContent).toContain("mise à jour");
  act(() => root.unmount());
});

it("does not report success for a stale undo or send it after midnight", async () => {
  vi.clearAllMocks();
  vi.mocked(checkInBooking).mockResolvedValueOnce({ ok: false, error: "changed" });
  for (const current of [false, true]) {
    const host = document.createElement("div");
    const root = createRoot(host);
    const result = vi.fn();
    act(() => root.render(<ArrivalAction id="b" name="Sam" start="visit" checkedAt="old" fr={false} currentDay={() => current} onResult={result} />));
    act(() => host.querySelector("button")!.click());
    await act(async () => { host.querySelector("button")!.click(); });
    expect(result).not.toHaveBeenCalled();
    expect(host.textContent).toContain("unconfirmed");
    expect(checkInBooking).toHaveBeenCalledTimes(current ? 1 : 0);
    act(() => root.unmount());
  }
});
