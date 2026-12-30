// @vitest-environment jsdom
// The fuller till on the page: a customer's credit and reward, no answer from the server, Undo, sales on hold and sellers.
import { createRoot } from "react-dom/client";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./stockroomWrite", () => ({
  stockroomWriteApi: { saveBookState: vi.fn(), updateSetting: vi.fn() },
  describeResult: () => ({ tone: "error", text: "Refused." }),
}));
import { featuresData } from "../featuresApi";
import { stockroomApi } from "./stockroomData";
import { stockroomWriteApi } from "./stockroomWrite";
import { Till } from "./TillPage";
import { readQueue } from "./till";
import { readOutbox, TRYING_MS } from "./tillCounter";
import { TillRefusal, tillCounterApi } from "./tillCounterApi";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const priya = { name: "Priya Shah", email: "priya@example.com", buys: 3 };
const can = { credit: [{ id: "credit1", last4: "CRED", leftMinor: 2000 }], cards: [], rewards: [{ id: "reward1", minor: 1000, until: "2027-03-01", birthday: false }], points: null };
const roots: ReturnType<typeof createRoot>[] = [];
const clock = { t: new Date(2026, 11, 24, 14).getTime() };
const click = async (el: Element | null | undefined) => { if (!el) throw new Error("not on the page"); await act(async () => { (el as HTMLElement).click(); }); };
const named = (text: string) => [...document.querySelectorAll("button")].find((b) => b.textContent === text);
const type = async (input: HTMLInputElement, value: string) => act(async () => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
});
const lastButton = () => [...document.querySelectorAll(".rp-dialog-foot button")].pop();
const add = (title: string) => click(document.querySelector(`[aria-label^='Add ${title}']`));
const online = () => act(async () => { window.dispatchEvent(new Event("online")); });

beforeEach(() => {
  localStorage.clear(); document.body.innerHTML = ""; clock.t = new Date(2026, 11, 24, 14).getTime();
  Object.assign(tillCounterApi, { people: vi.fn(async () => [priya]), look: vi.fn(async () => can), card: vi.fn(), spend: vi.fn(async (_k: string, _w: unknown, parts: unknown) => ({ parts })), back: vi.fn(async () => ({ ok: true })), sold: vi.fn(async () => ({ ok: true, points: 0 })) });
  vi.spyOn(stockroomApi, "setting").mockResolvedValue([]);
  vi.mocked(stockroomWriteApi.saveBookState).mockReset().mockImplementation(async (_id, mutate) => ({ status: "saved", state: mutate({ stock: 10, hist: [] }), merged: false, conflicts: [], written: [] }) as never);
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(async () => { await act(async () => { roots.splice(0).forEach((r) => r.unmount()); }); vi.restoreAllMocks(); });

async function mount() {
  const host = document.createElement("div"); document.body.appendChild(host);
  const root = createRoot(host); roots.push(root);
  const records = { books: [{ id: "oil", title: "Olive oil", listPrice: 22, currency: "CAD" }, { id: "jam", title: "Jam", listPrice: 11, currency: "CAD" }], states: { oil: { stock: 10, hist: [] }, jam: { stock: 10, hist: [] } }, taxCenter: null };
  await act(async () => { root.render(<Till records={records} now={() => clock.t} />); });
  return host;
}
/** Two olive oils ($44) for Priya, paid with a $10 reward and $20 credit, the rest by card. */
async function priyaPays() {
  await add("Olive oil"); await add("Olive oil");
  await click(document.querySelector(".rp-till-addwho"));
  await type(document.querySelector(".rp-till-findbox input")!, "priya");
  await click(document.querySelector(".rp-till-find li button"));
  await click(document.querySelector(".rp-till-pay button"));
  for (const s of [...document.querySelectorAll(".rp-till-uses [role=switch]")]) await click(s);
  await click(named("Card reader"));
  await click(lastButton());
}

describe("a customer at the till", () => {
  it("spends the reward and credit first, and records what the sale really came to", async () => {
    const host = await mount();
    await priyaPays();
    expect(vi.mocked(tillCounterApi.spend).mock.calls[0].slice(1)).toEqual([{ name: "Priya Shah", email: "priya@example.com" }, [{ kind: "reward", id: "reward1", minor: 1000 }, { kind: "credit", id: "credit1", minor: 2000, last4: "CRED" }]]);
    const [sale] = readQueue();
    expect(sale.lines.reduce((n, l) => n + Math.round(l.qty * l.price * 100), 0)).toBe(3400);
    expect(sale).toMatchObject({ paidMinor: 1400, customer: { email: "priya@example.com" }, tenders: [{ method: "Card", cents: 1400 }, { method: "Store credit", cents: 2000 }] });
    expect(host.querySelector(".rp-till-sold")!.textContent).toContain("Sold to Priya · CA$34.00");
    expect(readOutbox()).toEqual([]);
    clock.t += 9000;
    await online();
    expect(tillCounterApi.sold).toHaveBeenCalledWith(sale.key, expect.objectContaining({ email: "priya@example.com", paidMinor: 1400, num: sale.num }));
    const row = (vi.mocked(stockroomWriteApi.saveBookState).mock.results[0].value as Promise<{ state: { hist: Record<string, unknown>[] } }>);
    expect((await row).state.hist[0]).toMatchObject({ email: "priya@example.com", customer: "Priya Shah" });
  });

  it("a scanned shop card puts its person on the sale, and the shop hears it was a scan", async () => {
    vi.spyOn(featuresData, "watch").mockImplementation((onChange) => { onChange({ off: [], kept: [], on: ["shopcard"], closed: {} } as never); return () => {}; });
    tillCounterApi.person = vi.fn(async () => ({ email: "priya@example.com", name: "Priya Shah", can: { ...can, credit: [], rewards: [] } }));
    await mount();
    const search = document.querySelector<HTMLInputElement>(".rp-till-search")!;
    await type(search, "card-23456789abcdefghjklm");
    await act(async () => { search.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); });
    expect(tillCounterApi.person).toHaveBeenCalledWith("CARD-23456789ABCDEFGHJKLM");
    expect(document.body.textContent).toContain("Priya Shah");
    expect(search.value).toBe("");
    await add("Jam"); await click(document.querySelector(".rp-till-pay button")); await click(named("Card reader")); await click(lastButton());
    clock.t += 9000; await online();
    expect(vi.mocked(tillCounterApi.sold).mock.calls[0][1]).toMatchObject({ email: "priya@example.com", scanned: true });
  });

  it("a plain no records nothing and keeps the cart", async () => {
    vi.mocked(tillCounterApi.spend).mockRejectedValue(new TillRefusal("That credit was just used."));
    await mount(); await priyaPays();
    expect(readQueue()).toEqual([]); expect(readOutbox()).toEqual([]);
    expect(document.querySelector(".rp-till-sheet-warn")!.textContent).toBe("That credit was just used.");
    expect(document.querySelector(".rp-till-lines")!.textContent).toContain("Olive oil");
  });

  it("no answer records nothing and gives back whatever was taken, however long that takes", async () => {
    vi.mocked(tillCounterApi.spend).mockRejectedValue(new Error("timeout"));
    vi.mocked(tillCounterApi.back).mockRejectedValueOnce(new Error("offline"));
    await mount(); await priyaPays();
    const key = vi.mocked(tillCounterApi.spend).mock.calls[0][0];
    expect(readQueue()).toEqual([]);
    expect(readOutbox()).toMatchObject([{ op: "back", key }]);
    await online();
    expect(vi.mocked(tillCounterApi.back).mock.calls).toEqual([[key], [key]]);
    expect(readOutbox()).toEqual([]);
  });

  it("a till closed halfway through a payment gives it back when it opens again", async () => {
    localStorage.setItem("lm-admin-till-tell", JSON.stringify([{ op: "trying", key: "pos-abc-123456", at: clock.t }]));
    await mount();
    expect(tillCounterApi.back).not.toHaveBeenCalled();
    clock.t += TRYING_MS + 1;
    await online();
    expect(tillCounterApi.back).toHaveBeenCalledWith("pos-abc-123456");
  });

  it("Undo gives the credit back and puts the same things and customer in the cart", async () => {
    await mount(); await priyaPays();
    await click(named("Undo"));
    expect(tillCounterApi.back).toHaveBeenCalledWith(vi.mocked(tillCounterApi.spend).mock.calls[0][0]);
    expect(readQueue()).toEqual([]);
    expect(document.querySelector(".rp-till-total")!.textContent).toContain("CA$44.00");
    expect(document.querySelector(".rp-till-who")!.textContent).toContain("Priya Shah");
  });
});

describe("holding a sale and who sold it", () => {
  it("holds a sale, serves the next person, and swaps them back without losing either", async () => {
    await mount(); await add("Olive oil");
    await click(document.querySelector(".rp-till-hold"));
    await type(document.querySelector(".rp-dialog input")!, "Blue coat");
    await click(named("Hold it"));
    expect(document.querySelector(".rp-till-total")!.textContent).toContain("CA$0.00");
    await add("Jam");
    await click(document.querySelector(".rp-till-held button"));
    expect(document.querySelector(".rp-till-total")!.textContent).toContain("CA$22.00");
    expect(document.querySelector(".rp-till-held")!.textContent).toContain("CA$11.00");
    expect(JSON.parse(localStorage.getItem("lm-admin-till-held")!)).toHaveLength(1);
  });

  it("puts the seller on the sale, and shows no seller button until a name is added", async () => {
    vi.mocked(stockroomWriteApi.updateSetting).mockImplementation(async (_k, mutate) => ({ status: "saved", value: await mutate([]) }) as never);
    await mount();
    expect(document.querySelector(".rp-till-seller")).toBeNull();
    await click(named("More")); await click([...document.querySelectorAll("[role=menuitem], .rp-menu button")].find((b) => b.textContent === "Who's selling"));
    await type(document.querySelector(".rp-dialog input")!, "Mia Laurent");
    await click(named("Add"));
    expect(document.querySelector(".rp-till-seller")!.textContent).toContain("Mia");
    if (document.querySelector(".rp-dialog")) await click(document.querySelector(".rp-dialog [aria-label^='Close']"));
    await add("Jam"); await click(document.querySelector(".rp-till-pay button")); await click(named("Card reader")); await click(lastButton());
    expect(readQueue()[0]).toMatchObject({ soldBy: "Mia Laurent" });
    expect(tillCounterApi.spend).not.toHaveBeenCalled();
  });
});
