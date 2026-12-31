import { describe, expect, it, vi } from "vitest";
vi.mock("../../../lib/firebase", () => ({ auth: { currentUser: null }, db: {} }));
const { againWords, leftOver, sentWords } = await import("./SentList");

const at = new Date(Date.now() - 35 * 60_000).toISOString();
const order = { key: "k", orderId: "a1", number: "1042", topic: "orders/paid", at };

describe("what an app got", () => {
  it("says it in plain words", () => {
    expect(sentWords({ ...order, state: "sent" })).toEqual({ title: "Order 1042", note: "Sent 35 minutes ago" });
    expect(sentWords({ ...order, state: "sent", topic: "orders/refunded" }).note).toBe("Refund sent 35 minutes ago");
    expect(sentWords({ ...order, state: "failed", words: "It has no full shipping address." }).note).toBe("It has no full shipping address.");
    expect(sentWords({ ...order, state: "tracked" }).note).toBe("Tracking came back 35 minutes ago");
    expect(sentWords({ ...order, state: "untracked", words: "Your shop said no to its tracking number." }).note).toBe("Your shop said no to its tracking number.");
    expect(sentWords({ key: "r", state: "sent", at, readers: 1 }).title).toBe("1 new reader");
  });
  it("counts what's left, and says what sending again came to", () => {
    expect(leftOver(undefined)).toBe(0);
    expect(leftOver({ state: "fix", failed: 1, waiting: 2 })).toBe(3);
    expect(againWords({ sent: 1, gone: 0, waiting: 0, failed: 0 }, "Discord")).toEqual({ ok: true, words: "1 order sent to Discord." });
    expect(againWords({ sent: 2, gone: 0, waiting: 3, failed: 0 }, "Discord").words).toBe("2 orders sent to Discord. 3 go by themselves in a few minutes.");
    expect(againWords({ sent: 0, gone: 0, waiting: 0, failed: 1 }, "Discord")).toEqual({ ok: false, words: "1 order still didn't go. The reason is beside it." });
    expect(againWords({ sent: 0, gone: 1, waiting: 0, failed: 0 }, "Discord").words).toBe("There was nothing left to send.");
  });
});
