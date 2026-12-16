// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, test, vi } from "vitest";
import { ParcelNumber } from "./ParcelNumber";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
test("copies only the chosen parcel and selects the right number if clipboard access fails", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const writeText = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error("blocked"));
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  try {
    act(() => root.render(<><ParcelNumber number="001-A" design={{}} /><ParcelNumber number="002-B" design={{}} /></>));
    const buttons = host.querySelectorAll("button");
    await act(async () => buttons[1].click());
    expect(writeText).toHaveBeenCalledWith("002-B");
    expect(host.querySelectorAll('[role="status"]')[1].textContent).toContain("copied");
    await act(async () => buttons[0].click());
    expect(window.getSelection()?.toString()).toBe("001-A");
    expect(host.querySelectorAll('[role="status"]')[0].textContent).toContain("manually");
  } finally {
    vi.unstubAllGlobals();
    act(() => root.unmount());
    host.remove();
  }
});
