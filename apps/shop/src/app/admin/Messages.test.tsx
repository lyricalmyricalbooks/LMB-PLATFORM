// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const { data } = vi.hoisted(() => ({ data: { page: vi.fn(), counts: vi.fn(), setStatus: vi.fn(), erase: vi.fn(), reply: vi.fn(), ordersFor: vi.fn(), from: vi.fn() } }));
vi.mock("./messagesApi", () => ({ messagesData: data }));
vi.mock("./api", () => ({ adminApi: {} }));
vi.mock("./bookingsApi", () => ({ useBookingsOn: () => false }));
vi.mock("./PaymentLinkDialog", () => ({ PaymentLinkDialog: () => null }));
vi.mock("./savedReplies", () => ({ savedRepliesStore: { load: async () => [], save: async () => {} } }));
vi.mock("./customers/CustomerBrief", () => ({ CustomerBrief: () => null, useOrdersOf: () => ({ orders: [], full: false }) }));
import Messages from "./Messages";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const at = (day: number) => new Date(2026, 0, day, 9).toISOString();
let host: HTMLElement, root: Root;
const text = (sel: string) => host.querySelector(sel)?.textContent || "";
const press = (el?: Element | null) => act(async () => { (el as HTMLElement).click(); });
const button = (words: string) => [...host.querySelectorAll("button")].find((b) => b.textContent?.includes(words));
const write = (words: string) => act(async () => {
  const box = host.querySelector("textarea")!;
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(box, words);
  box.dispatchEvent(new Event("input", { bubbles: true }));
});

beforeEach(async () => {
  vi.clearAllMocks();
  data.page.mockResolvedValue({ messages: [
    { id: "new", name: "Newest Nia", email: "n@example.com", message: "Hi", status: "new", createdAt: at(5) },
    { id: "old", name: "Waiting Wes", email: "w@example.com", message: "Still there?", status: "new", createdAt: at(2) },
    { id: "done", name: "Read Rae", email: "r@example.com", message: "Thanks", status: "read", createdAt: at(1) },
  ], cursor: null, more: false });
  data.counts.mockResolvedValue({ all: 3, unread: 2, archived: 0 });
  data.setStatus.mockResolvedValue(undefined);
  data.reply.mockImplementation(async (_id: string, body: string) => ({ at: at(6), body }));
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  await act(async () => { root.render(<Messages />); });
});
afterEach(async () => { await act(async () => root.unmount()); host.remove(); });

it("opens on whoever has waited longest, and leaves them New until pressed", async () => {
  expect(text(".mb-head h2")).toBe("Waiting Wes");
  expect(data.setStatus).not.toHaveBeenCalled();
  await press(host.querySelector("#message-old"));
  expect(data.setStatus).toHaveBeenCalledWith("old", "read");
});

it("stays on the person just answered, and offers the next one", async () => {
  await write("Yes, it goes out Monday.");
  await press(button("Send reply"));
  expect(data.reply).toHaveBeenCalledWith("old", "Yes, it goes out Monday.");
  expect(text(".mb-head h2")).toBe("Waiting Wes");
  expect(text(".mb-said[data-you]")).toContain("Monday");
  await press(button("Next: Newest Nia"));
  expect(text(".mb-head h2")).toBe("Newest Nia");
});

it("keeps a half-written reply while another message is read", async () => {
  await write("Half a thought");
  await press(host.querySelector("#message-new"));
  expect(host.querySelector("textarea")!.value).toBe("");
  await press(host.querySelector("#message-old"));
  expect(host.querySelector("textarea")!.value).toBe("Half a thought");
});

it("goes back to the list after archiving, where a phone shows the list", async () => {
  await press(host.querySelector("#message-old"));
  expect(host.querySelector(".mb")!.hasAttribute("data-open")).toBe(true);
  await press([...host.querySelectorAll(".mb-head-acts button")].find((b) => b.textContent === "Archive"));
  expect(data.setStatus).toHaveBeenCalledWith("old", "archived");
  expect(host.querySelector(".mb")!.hasAttribute("data-open")).toBe(false);
  expect(text(".mb-head h2")).toBe("Newest Nia");
});
