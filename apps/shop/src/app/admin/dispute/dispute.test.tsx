// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("../../../lib/firebase", () => ({ auth: { currentUser: null }, db: {}, storage: {} }));
import { BankCard } from "./BankCard";
import { disputeApi, type BankQuestion } from "./disputeApi";
import { draftWords, dueLeaf, FILE_KINDS, reasonWords } from "./disputeView";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const order = { id: "o1", customer: { name: "Dana Oduya" }, disputeId: "du_1", disputeStatus: "needs_response", stripePaymentIntentId: "pi_1", items: [] };
const base: BankQuestion = {
  status: "needs_response", reason: "product_not_received", amountMinor: 6900, currency: "CAD", dueAt: new Date(Date.now() + 15 * 864e5).toISOString(), asking: false, canAnswer: true, elsewhere: false, withBank: false, late: false, feeMinor: 1500,
  proof: [{ id: "delivery", delivered: "2026-12-09", sent: "2026-12-05", carrier: "Canada Post", tracking: "7023210039414604" }, { id: "receipt", count: 3 }], files: [], sentAt: "", sentWith: 0,
};
let host: HTMLDivElement, root: Root;
const onChanged = vi.fn(), onRefund = vi.fn();
const show = async (q: Partial<BankQuestion>) => {
  vi.spyOn(disputeApi, "read").mockResolvedValue({ ...base, ...q });
  await act(async () => root.render(<BankCard order={order} onChanged={onChanged} onRefund={onRefund} />));
};
const press = (words: string) => act(async () => { [...document.querySelectorAll("button")].filter((b) => b.textContent === words).at(-1)!.click(); });
beforeEach(() => { host = document.body.appendChild(document.createElement("div")); root = createRoot(host); onChanged.mockReset(); onRefund.mockReset(); });
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.restoreAllMocks(); });

it("sends the words and only the ticked proof, once the owner says yes", async () => {
  const send = vi.spyOn(disputeApi, "send").mockResolvedValue({ status: "under_review" });
  await show({});
  expect(host.textContent).toMatch(/Dana's bank took back .*69/);
  await act(async () => (host.querySelector('[aria-label="Send: The receipt"]') as HTMLElement).click());
  await press("Send to the bank");
  expect(send).not.toHaveBeenCalled();
  await press("Send it");
  expect(send).toHaveBeenCalledWith("o1", { words: "The order was delivered to Dana's address on December 9.", proof: ["delivery"] });
  expect(onChanged).toHaveBeenCalled();
});

it("only gives the money up after a yes, and refunds a question instead", async () => {
  const giveUp = vi.spyOn(disputeApi, "giveUp").mockResolvedValue({ status: "lost" });
  await show({});
  await press("Let them keep the money");
  expect(giveUp).not.toHaveBeenCalled();
  await press("Let them keep it");
  expect(giveUp).toHaveBeenCalledWith("o1");
  await act(async () => root.unmount()); root = createRoot(host);
  await show({ asking: true, feeMinor: 0 });
  expect(host.textContent).toContain("No money has been taken yet");
  expect(host.textContent).not.toContain("Answering costs");
  await press("Refund them instead");
  expect(onRefund).toHaveBeenCalled();
});

it("offers no answer once it is sent, late or answered elsewhere", async () => {
  for (const q of [{ withBank: true, canAnswer: false, sentAt: new Date().toISOString(), sentWith: 5 }, { late: true, canAnswer: false }, { elsewhere: true, canAnswer: false }]) {
    await act(async () => root.unmount()); root = createRoot(host);
    await show(q);
    expect(host.querySelector("textarea")).toBeNull();
  }
  await act(async () => root.unmount()); root = createRoot(host);
  await show({ withBank: true, canAnswer: false, sentAt: new Date().toISOString(), sentWith: 5 });
  expect(host.textContent).toContain("Today, with 5 pieces of proof");
});

it("says why in plain words, and never claims more than the ticked proof", () => {
  expect(reasonWords("Dana", { reason: "fraudulent", asking: false })).toContain("didn't make this payment");
  expect(reasonWords("Dana", { reason: "bank_cannot_process", asking: false })).toContain("didn't say why");
  expect(draftWords("Dana", "general", [])).toBe("");
  expect(draftWords("Dana", "product_not_received", [{ id: "delivery", delivered: "", sent: "2026-12-05", carrier: "UPS", tracking: "" }])).toBe("The order was sent to Dana's address on December 5 with UPS.");
  expect(FILE_KINDS.at(-1)![1]).toBe("Something else");
  // Ten in the evening of the 24th in the shop (Eastern time), whatever clock the computer keeps.
  const now = new Date("2026-12-25T03:00:00Z");
  expect(dueLeaf("2026-12-25T06:00:00Z", now)).toEqual({ month: "December", day: "25", left: "Tomorrow" });
  expect(dueLeaf("2026-12-25T04:30:00Z", now)).toEqual({ month: "December", day: "24", left: "Today" });
  expect(dueLeaf("", now)).toBeNull();
});
