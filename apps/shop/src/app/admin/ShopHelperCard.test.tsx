// @vitest-environment jsdom
// Settings › Billing › Shop helper: nothing for a shop it isn't offered to, and the owner's switch and limit.
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../../lib/firebase", () => ({ auth: { currentUser: { getIdToken: async () => "pass" } } }));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const { ShopHelperCard, helperLimitCents } = await import("./ShopHelperCard");
const { shopHelperApi } = await import("./shopHelper");

const STATUS = { available: true, on: false, limitCents: 500, usedCents: 0, currency: "CAD" as const, trial: false, trialLimitCents: 100, stopped: "" as const };
let root: Root | null = null;
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ""; vi.restoreAllMocks(); });
const flush = async () => { for (let i = 0; i < 5; i++) await act(async () => { await Promise.resolve(); }); };
const mount = async () => {
  const host = document.createElement("div"); document.body.append(host);
  root = createRoot(host);
  act(() => root!.render(h(ShopHelperCard)));
  await flush();
};
const text = () => document.body.textContent || "";

describe("Shop helper card", () => {
  it("shows nothing when the helper isn't offered, or can't be read", async () => {
    vi.spyOn(shopHelperApi, "call").mockResolvedValue({ ...STATUS, available: false });
    await mount();
    expect(text()).toBe("");
    act(() => root!.unmount()); document.body.innerHTML = "";
    vi.spyOn(shopHelperApi, "call").mockRejectedValue(new Error("no"));
    await mount();
    expect(text()).toBe("");
  });

  it("starts off, and the switch turns it on", async () => {
    const call = vi.spyOn(shopHelperApi, "call").mockImplementation(async (body = {}) => ({ ...STATUS, on: body.on ?? false }));
    await mount();
    expect(text()).toContain("nothing is sent to an AI and nothing is billed");
    await act(async () => { (document.querySelector('[role="switch"]') as HTMLButtonElement).click(); });
    await flush();
    expect(call).toHaveBeenLastCalledWith({ op: "set", on: true });
    expect(text()).toContain("$0.00 of $5.00 used this month");
  });

  it("counts against the trial's smaller share, and says when a bill is unpaid", async () => {
    vi.spyOn(shopHelperApi, "call").mockResolvedValue({ ...STATUS, on: true, trial: true, usedCents: 100, stopped: "unpaid" });
    await mount();
    expect(text()).toContain("$1.00 of $1.00 used this month");
    expect(text()).toContain("Waiting until your last bill is paid.");
  });

  it("takes a limit from $1 to $100 only", () => {
    expect(helperLimitCents("5")).toBe(500);
    expect(helperLimitCents("$12.50")).toBe(1250);
    expect(helperLimitCents("0.99")).toBeNull();
    expect(helperLimitCents("101")).toBeNull();
    expect(helperLimitCents("five")).toBeNull();
  });
});
