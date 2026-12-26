// @vitest-environment jsdom
// The Helper tab's own on/off switch: on shows the chat, off asks nothing and says so, and Colophon's switch for every
// shop shows its own words with nothing to press.
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../lib/firebase", () => ({ auth: { currentUser: null }, db: {}, storage: {} }));
vi.mock("./HelperChat", () => ({ HelperChat: () => h("p", {}, "THE CHAT"), useFreshChat: () => true, useSkills: () => [] }));
vi.mock("./activity", () => ({ Activity: () => null }));
vi.mock("./approvals", () => ({ WhoCanSayYes: () => null }));
vi.mock("./ownAi", () => ({ UseYourOwnAi: () => null }));
vi.mock("./rules", () => ({ Remembered: () => null }));
vi.mock("./routines", () => ({ WhileAway: () => null }));
vi.mock("../riso/components", async (load) => ({ ...(await load<object>()), PageActions: ({ children }: { children: React.ReactNode }) => children }));
const { shopHelperApi, shopActionsApi } = await import("../shopHelper");
const { HelperPage } = await import("./HelperPage");
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const STATUS = { available: true, on: true, limitCents: 500, usedCents: 142, currency: "CAD" as const, trial: false, stopped: "" as const };
let root: Root | null = null;
const flush = () => act(async () => { await new Promise((r) => setTimeout(r)); });
async function mount(status: object) {
  let now: any = { ...STATUS, ...status };
  const call = vi.spyOn(shopHelperApi, "call").mockImplementation(async (body = {}) => { if (body.op === "set") now = { ...now, on: body.on }; return now; });
  vi.spyOn(shopActionsApi, "call").mockResolvedValue({});
  const host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  act(() => root!.render(h(HelperPage, { onOpenDraft: () => {}, onOpenTab: () => {} })));
  await flush();
  return call;
}
const text = () => document.body.textContent || "";
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ""; vi.restoreAllMocks(); });

describe("the Helper tab's switch", () => {
  it("turns off and on again from the page itself", async () => {
    const call = await mount({});
    expect(text()).toContain("THE CHAT");
    expect(text()).toContain("New chat");
    expect(text()).toContain("Playbooks");
    await act(async () => { (document.querySelector('[role="switch"]') as HTMLButtonElement).click(); });
    expect(call).toHaveBeenLastCalledWith({ op: "set", on: false });
    expect(text()).toContain("The Helper is off");
    expect(text()).not.toContain("THE CHAT");
    await act(async () => { ([...document.querySelectorAll("button")].find((b) => b.textContent === "Turn it on") as HTMLButtonElement).click(); });
    expect(call).toHaveBeenLastCalledWith({ op: "set", on: true });
    expect(text()).toContain("THE CHAT");
  });

  it("stays as it was, and says why, when the switch can't be saved", async () => {
    const call = await mount({});
    call.mockRejectedValue(new Error("Only the owner can do this."));
    await act(async () => { (document.querySelector('[role="switch"]') as HTMLButtonElement).click(); });
    expect(text()).toContain("Only the owner can do this.");
    expect(text()).toContain("THE CHAT");
  });

  it("says when Colophon switched it off for every shop, with nothing to turn on", async () => {
    await mount({ available: false, on: false, offForAll: true });
    expect(text()).toContain("The Helper is off for every shop");
    expect(text()).not.toContain("Turn it on");
    expect(text()).not.toContain("THE CHAT");
  });
});
