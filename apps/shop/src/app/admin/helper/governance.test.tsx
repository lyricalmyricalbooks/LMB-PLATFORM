// @vitest-environment jsdom
// Governance UI tests (F17): Activity filters/search/step recovery, WhoCanSayYes limits,
// WhileAway routines/pause/preview, UseYourOwnAi stats, and Remembered structured rules.
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { callMock, linksMock, booksMock } = vi.hoisted(() => ({
  callMock: vi.fn(),
  linksMock: vi.fn(),
  booksMock: vi.fn(),
}));

vi.mock("../../../lib/firebase", () => ({ auth: { currentUser: { email: "owner@example.com", uid: "u1" } }, db: {}, storage: {} }));
vi.mock("../shopHelper", () => ({
  shopActionsApi: { call: (...a: unknown[]) => callMock(...a) },
  ownAiApi: { call: (...a: unknown[]) => linksMock(...a) },
}));
vi.mock("./data", () => ({
  helperData: { books: (...a: unknown[]) => booksMock(...a) },
}));
vi.mock("../riso/components", async (real) => {
  const mod = await real<Record<string, unknown>>();
  return {
    ...mod,
    Dialog: ({ open, title, children }: { open: boolean; title: string; children: React.ReactNode }) =>
      (open ? h("div", { role: "dialog", "aria-label": title }, h("h2", {}, title), children) : null),
  };
});

import { Activity } from "./activity";
import { WhoCanSayYes } from "./approvals";
import { WhileAway } from "./routines";
import { UseYourOwnAi } from "./ownAi";
import { Remembered } from "./rules";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 10)); });
const render = async (node: React.ReactElement) => {
  const host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  act(() => root!.render(node));
  await flush();
};
const buttonByText = (label: string) =>
  [...document.querySelectorAll("button")].find((b) => b.textContent?.trim() === label) as HTMLButtonElement | undefined;

describe("Helper governance UI (F17)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    booksMock.mockResolvedValue([
      { id: "mug", title: "Blue Mug", status: "published", trackInventory: true },
      { id: "card", title: "Gift Card", status: "published", trackInventory: false },
    ]);
  });

  afterEach(() => {
    act(() => root?.unmount());
    root = null;
    document.body.innerHTML = "";
  });

  it("Activity filters, searches, and runs needs-you step recovery", async () => {
    const jobItem = {
      type: "job", id: "j1", summary: "Holiday prices", asked: "Change prices", by: "owner@example.com",
      approvedBy: "owner@example.com", undoneBy: "", model: "", secondOpinion: false,
      createdAt: "2026-12-20T14:00:00Z", approvedAt: "2026-12-20T14:01:00Z", undoneAt: "", status: "needs-you",
      steps: [
        { on: "2026-12-20", status: "needs-you", note: "Product changed.", summary: "Change mug", changes: [], make: null },
        { on: "2026-12-28", status: "waiting", note: "", summary: "Change back", changes: [], make: null },
      ],
    };
    callMock.mockImplementation(async (body: any) => {
      if (body.op === "activity") return { activity: [jobItem], more: "" };
      if (body.op === "jobStepRetry") return { job: { ...jobItem, status: "running", steps: [{ ...jobItem.steps[0], status: "done" }, jobItem.steps[1]] } };
      if (body.op === "jobStepSkip") return { job: { ...jobItem, status: "done", steps: [{ ...jobItem.steps[0], status: "done" }, { ...jobItem.steps[1], status: "skipped" }] } };
      return {};
    });

    await render(h(Activity, { open: true, onClose: () => {} }));
    expect(document.body.textContent).toContain("Needs you");
    await act(async () => { buttonByText("Your AI")?.click(); });
    expect(callMock).toHaveBeenCalledWith({ op: "activity", filter: "outside" });

    await act(async () => { buttonByText("Try again")?.click(); });
    expect(callMock).toHaveBeenCalledWith({ op: "jobStepRetry", id: "j1", index: 0 });
    await act(async () => { buttonByText("Skip")?.click(); });
    expect(callMock).toHaveBeenCalledWith({ op: "jobStepSkip", id: "j1", index: 1 });
  });

  it("WhoCanSayYes loads and saves numeric owner limits", async () => {
    callMock.mockImplementation(async (body: any) => ({
      owner: true,
      approvals: [{ id: "sale", title: "Sales", who: "team" }],
      limits: body.limits || { maxSalePercent: 20, maxPriceDropPercent: null, maxBatchProducts: 5 },
    }));

    await render(h(WhoCanSayYes));
    const saleInput = document.querySelector("#ha-lim-sale") as HTMLInputElement;
    expect(saleInput.value).toBe("20");

    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(saleInput, "35");
      saleInput.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => {
      document.querySelector(".ha-limits")?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    expect(callMock).toHaveBeenLastCalledWith({
      op: "approvalSet",
      limits: { maxSalePercent: 35, maxPriceDropPercent: null, maxBatchProducts: 5 },
    });
    expect(document.body.textContent).toContain("Limits saved.");
  });

  it("WhileAway renders 6 routines, lastRun, pausedUntil controls, and dry-run preview", async () => {
    callMock.mockImplementation(async (body: any) => {
      if (body.op === "routines" || body.op === "routineSet") {
        const pausedUntil = body.pausedUntil ?? "";
        return {
          pausedUntil,
          routines: {
            email: false,
            pausedUntil,
            lastRun: { at: "2026-12-22T09:00:00Z", day: "2026-12-22", done: 1, waiting: 2 },
            jobs: [
              "search-look", "search-words", "slow-stock", "below-cost", "broken-links", "expired-codes",
            ].map((id) => ({ id, title: `Routine ${id}`, level: "ask", yeses: 0, needed: 10, mayDo: false })),
          },
        };
      }
      if (body.op === "routinePreview") {
        return {
          pausedUntil: "",
          budgetLeft: 19,
          wouldDo: [{ id: "w1", title: "Fix search words", why: "Missing", summary: "Write 1 description" }],
          wouldAsk: [{ id: "a1", title: "Expired code OLD10", why: "Ended" }],
        };
      }
      return {};
    });

    await render(h(WhileAway, { open: true, onClose: () => {} }));
    expect(document.body.textContent).toContain("Last check on 2026-12-22");
    expect(document.querySelectorAll(".hp-away li")).toHaveLength(6);

    const pauseInput = document.querySelector("#hp-away-pause") as HTMLInputElement;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(pauseInput, "2026-12-30");
      pauseInput.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => { buttonByText("Save pause")?.click(); });
    expect(callMock).toHaveBeenCalledWith({ op: "routineSet", pausedUntil: "2026-12-30" });
    expect(document.body.textContent).toContain("Paused until 2026-12-30.");

    await act(async () => { buttonByText("See what it would do today")?.click(); });
    expect(document.body.textContent).toContain("Nothing was changed.");
    expect(document.body.textContent).toContain("19 of 20 automatic changes left today");
    expect(document.body.textContent).toContain("Write 1 description");
  });

  it("UseYourOwnAi displays usage stats and plain-word tool labels", async () => {
    callMock.mockResolvedValue({ owner: true });
    linksMock.mockResolvedValue({
      address: "https://colophon.example/mcp",
      links: [{ id: "l1", name: "Claude", by: "owner@example.com", createdAt: "2026-12-20T12:00:00Z", lastUsedAt: "2026-12-22T12:00:00Z", callCount: 12, errorCount: 2, lastTool: "helper.propose" }],
    });

    await render(h(UseYourOwnAi));
    expect(document.body.textContent).toContain("12 uses");
    expect(document.body.textContent).toContain("2 problems");
    expect(document.body.textContent).toContain("Prepared a change");
  });

  it("Remembered creates structured never_sale and keep_stock rules directly without AI", async () => {
    callMock.mockImplementation(async (body: any) => {
      if (body.op === "rules") return { rules: [] };
      if (body.op === "ruleAdd") return { rules: [{ id: "r1", kind: "never_sale", text: "Never put Blue Mug on sale" }] };
      return {};
    });

    await render(h(Remembered, { open: true, onClose: () => {} }));
    const kindSelect = document.querySelector('select[aria-label="Rule type"]') as HTMLSelectElement;
    await act(async () => {
      kindSelect.value = "never_sale";
      kindSelect.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await flush();
    await act(async () => {
      document.querySelector(".ha-rule-add")?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    expect(callMock).toHaveBeenCalledWith({ op: "ruleAdd", rules: [{ kind: "never_sale", productId: "mug" }] });

    await act(async () => {
      kindSelect.value = "keep_stock";
      kindSelect.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await flush();
    const minStock = document.querySelector('input[aria-label="Minimum stock"]') as HTMLInputElement;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(minStock, "8");
      minStock.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => {
      document.querySelector(".ha-rule-add")?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    expect(callMock).toHaveBeenLastCalledWith({ op: "ruleAdd", rules: [{ kind: "keep_stock", productId: "mug", keep: 8 }] });
  });
});
