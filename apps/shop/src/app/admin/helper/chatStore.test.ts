// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_THREADS, clearChatStore, deleteThread, loadShortcuts, loadThreads, removeShortcut, sanitizeMessageForStorage, saveShortcut, scrubPii, searchThreads, upsertThread } from "./chatStore";

describe("per-user helper chatStore (F18)", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it("is a strict no-op when uid is empty and isolates threads per uid", () => {
    expect(upsertThread("", { id: "t0", messages: [{ id: 1, from: "you", text: "hi" }] })).toEqual([]);
    expect(loadThreads("")).toEqual([]);
    expect(saveShortcut("", { label: "Sales", prompt: "What did I sell today?" })).toEqual([]);

    upsertThread("u1", { id: "t1", messages: [{ id: 1, from: "you", text: "Blue mug stock" }] });
    upsertThread("u2", { id: "t2", messages: [{ id: 1, from: "you", text: "Red bowl sales" }] });
    expect(loadThreads("u1").map((t) => t.id)).toEqual(["t1"]);
    expect(loadThreads("u2").map((t) => t.id)).toEqual(["t2"]);

    deleteThread("u1", "t1");
    expect(loadThreads("u1")).toEqual([]);
    expect(loadThreads("u2")).toHaveLength(1);
    clearChatStore("u2");
    expect(loadThreads("u2")).toEqual([]);
  });

  it("scrubs customer PII and strips ephemeral/sensitive fields on save", () => {
    expect(scrubPii("Email jane.doe@example.com or call 555-234-5678 on 2026-12-26")).toBe("Email [email] or call [phone] on 2026-12-26");

    const cleaned = sanitizeMessageForStorage({
      id: 7,
      from: "helper",
      text: "Check jane.doe@example.com 555-234-5678",
      asked: "Reply to jane@example.com",
      photos: ["blob:123"],
      write: { job: { ask: "x", draft: async () => ({ lines: [], use: () => null }) }, lines: [], use: () => null, status: "used" },
      waiting: [{ id: "m1", name: "Jane Doe", message: "Secret msg" }],
      reply: { messageId: "m1", name: "Jane Doe", theirs: "Customer text", draft: "Draft reply", sent: false },
      open: { tab: "orders", title: "Order LM-1", prefill: { email: "jane@example.com" }, rows: [["Customer", "Jane Doe"]], finish: { run: "refund", args: { email: "jane@example.com" }, id: "f1", request: { x: 1 }, status: "done", said: "Refunded" } },
      change: {
        id: "c1", action: "customer.note", summary: "Add note", status: "done", createdAt: "", appliedAt: "", undoneAt: "", make: null, skipped: [],
        changes: [
          { product: "Mug", productId: "mug", variantId: "", field: "retailPrice", label: "Price", from: 20, to: 22 },
          { product: "Jane Doe", productId: "c1", variantId: "", field: "note", label: "Note", from: "", to: "VIP jane@example.com", private: true },
        ],
      },
    });

    const dump = JSON.stringify(cleaned);
    expect(dump).not.toMatch(/jane\.doe@example\.com|jane@example\.com|555-234-5678|blob:123|Secret msg|Customer text|Draft reply|Jane Doe/);
    expect(cleaned.text).toContain("You used it.");
    expect(cleaned.text).toContain("Customer reply draft removed on save.");
    expect(cleaned.change?.changes).toHaveLength(1);
    expect(cleaned.open?.prefill).toBeUndefined();
    expect(cleaned.open?.rows).toBeUndefined();
  });

  it("caps threads at MAX_THREADS, survives malformed JSON and QuotaExceededError, and searches", () => {
    localStorage.setItem("colophon-helper-threads:u1", "{not-json");
    expect(loadThreads("u1")).toEqual([]);

    for (let i = 0; i < MAX_THREADS + 3; i += 1) {
      upsertThread("u1", { id: `t${i}`, messages: [{ id: 1, from: "you", text: `Topic ${i}` }] });
    }
    const saved = loadThreads("u1");
    expect(saved).toHaveLength(MAX_THREADS);
    expect(searchThreads(saved, `Topic ${MAX_THREADS + 2}`)).toHaveLength(1);

    const realSetItem = Storage.prototype.setItem;
    let attempts = 0;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, k: string, v: string) {
      attempts += 1;
      if (attempts <= 2) throw new Error("QuotaExceededError");
      return realSetItem.call(this, k, v);
    });
    const afterQuota = upsertThread("u1", { id: "t-new", messages: [{ id: 1, from: "you", text: "Fresh chat" }] });
    expect(afterQuota[0].id).toBe("t-new");
    expect(attempts).toBe(3);
  });

  it("saves, deduplicates, and removes owner shortcuts scoped by uid", () => {
    saveShortcut("u1", { label: "Daily sales", prompt: "What did I sell today?" });
    saveShortcut("u1", { label: "Today sales", prompt: "what did i sell today?" });
    saveShortcut("u1", { label: "Sold out", prompt: "What's sold out?" });
    expect(loadShortcuts("u1")).toHaveLength(2);
    expect(loadShortcuts("u2")).toEqual([]);
    const id = loadShortcuts("u1")[0].id;
    removeShortcut("u1", id);
    expect(loadShortcuts("u1")).toHaveLength(1);
  });
});
