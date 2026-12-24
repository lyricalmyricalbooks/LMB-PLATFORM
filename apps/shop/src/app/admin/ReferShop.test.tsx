// @vitest-environment jsdom
// Settings › Refer a shop against a pretend platform: the link copies, the bill adds its free month, a failed read can
// be tried again, and a shop whose plan hasn't started sees no link.
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";

vi.mock("../../lib/firebase", () => ({ auth: { currentUser: { getIdToken: async () => "pass" } } }));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const { platformPlanSource } = await import("./platformPlanApi");
const { ReferShopSettings } = await import("./ReferShop");

const PLAN = { plan: "both", state: "active", access: "open", hasCard: true, hub: "https://platform.example/api/shop-billing/", shopId: "moth-press", link: "https://platform.example/account/" };
const REFERRALS = {
  link: "https://platform.example/from/moth-press", offer: { months: 1, amount: "" }, left: "",
  bill: { date: "2026-12-12T12:00:00Z", lines: [{ words: "Colophon plan", amount: "$5.00", kind: "fee" }, { words: "Free month, Juniper Tea / Mois gratuit, Juniper Tea", amount: "-$5.00", kind: "free-month" }], subtotal: "$0.00", discount: "", tax: "", total: "$0.00" },
  shops: [{ name: "", invitedAt: "2026-12-02T12:00:00Z", step: 1, state: "opened" }],
};
let root: Root | null = null;
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ""; vi.unstubAllGlobals(); });
const flush = async () => { for (let i = 0; i < 10; i++) await act(async () => { await Promise.resolve(); }); };
const text = () => document.body.textContent || "";
const button = (label: string) => [...document.querySelectorAll("button")].find((b) => b.textContent?.trim() === label)!;
async function open(plan: unknown, answers: Array<[number, unknown]>) {
  const fetcher = vi.fn(async (_url: string, _init: RequestInit) => { const [status, body] = answers.length > 1 ? answers.shift()! : answers[0]; return { ok: status < 300, status, json: async () => body } as Response; });
  vi.stubGlobal("fetch", fetcher);
  vi.spyOn(platformPlanSource, "watch").mockImplementation((next: any) => { next(plan); return () => {}; });
  const box = document.body.appendChild(document.createElement("div"));
  root = createRoot(box);
  await act(async () => root!.render(h(ReferShopSettings)));
  await flush();
  return fetcher;
}

it("shows the link, the bill with its free month, and who was invited", async () => {
  const fetcher = await open(PLAN, [[200, { ok: true, referrals: REFERRALS }]]);
  expect(fetcher.mock.calls[0][0]).toBe("https://platform.example/api/shop-billing/referrals");
  expect(text()).toContain("When they start paying, you each get a month's fee free.");
  expect(text()).toContain("Free month, Juniper Tea-$5.00");
  expect(text()).toContain("A shop that isn't named yet");
  const writeText = vi.fn(async () => {});
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  await act(async () => button("Copy link").click());
  expect(writeText).toHaveBeenCalledWith("https://platform.example/from/moth-press");
  await act(async () => button("Message it").click());
  expect(writeText).toHaveBeenLastCalledWith(expect.stringContaining("https://platform.example/from/moth-press"));
});

it("says a failed read plainly and tries again", async () => {
  await open(PLAN, [[502, { ok: false, message: "Try again in a minute." }], [200, { ok: true, referrals: { ...REFERRALS, bill: null, shops: [] } }]]);
  expect(text()).toContain("Invites not loaded");
  await act(async () => button("Try again").click());
  await flush();
  expect(text()).toContain("No bill coming up");
  expect(text()).toContain("No one yet");
});

it("shows no link before the plan has started", async () => {
  const fetcher = await open(null, [[200, {}]]);
  expect(text()).toContain("Your invite link comes with your plan");
  expect(fetcher).not.toHaveBeenCalled();
});
