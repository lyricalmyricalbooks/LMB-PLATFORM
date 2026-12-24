// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

const ask = vi.fn();
let user: any = null;
vi.mock("./customerAsk", () => ({ customerAsk: ask }));
vi.mock("../../lib/authSession", () => ({ restoredUser: async () => user }));
const { forgetSaved, syncSaved } = await import("./savedSync");
const { readWishlist, SAVED_SYNC_KEY, writeWishlist } = await import("./wishlist");
const agreed = () => JSON.parse(localStorage.getItem(SAVED_SYNC_KEY) || "null");

describe("saved items on every device", () => {
  beforeEach(() => { localStorage.clear(); ask.mockReset(); user = { uid: "u1", emailVerified: true }; window.history.replaceState(null, "", "/"); });

  it("asks nothing for a guest, an unproven email or a Studio preview", async () => {
    writeWishlist(["a"]);
    user = null; await syncSaved();
    user = { uid: "u1", emailVerified: false }; await syncSaved();
    user = { uid: "u1", emailVerified: true }; window.history.replaceState(null, "", "/?preview=true"); await syncSaved();
    expect(ask).not.toHaveBeenCalled();
  });

  it("joins what was hearted here with what the account has, then sends only changes", async () => {
    writeWishlist(["a"]);
    ask.mockResolvedValueOnce({ saved: ["b", "a"] });
    await syncSaved();
    expect(ask).toHaveBeenLastCalledWith({ action: "accountSaved", add: ["a"], remove: [] });
    expect(readWishlist()).toEqual(["b", "a"]);
    await syncSaved();
    expect(ask).toHaveBeenCalledTimes(1);
    writeWishlist(["a", "c"]);
    ask.mockResolvedValueOnce({ saved: ["a", "c"] });
    await syncSaved();
    expect(ask).toHaveBeenLastCalledWith({ action: "accountSaved", add: ["c"], remove: ["b"] });
  });

  it("keeps a heart pressed while the answer was on its way", async () => {
    writeWishlist(["a"]);
    ask.mockImplementationOnce(async () => { writeWishlist(["a", "new"]); return { saved: ["a", "z"] }; });
    await syncSaved();
    expect(readWishlist()).toEqual(["a", "z", "new"]);
    expect(agreed().ids).toEqual(["a", "z"]);
  });

  it("changes nothing here when the account can't be reached", async () => {
    writeWishlist(["a"]);
    ask.mockResolvedValueOnce(null);
    await syncSaved();
    expect(readWishlist()).toEqual(["a"]);
    expect(agreed()).toBeNull();
  });

  it("never gives one customer another's list, and clears the device on signing out", async () => {
    localStorage.setItem(SAVED_SYNC_KEY, JSON.stringify({ uid: "someone", ids: ["theirs"], at: Date.now() }));
    writeWishlist(["theirs", "mine"]);
    ask.mockResolvedValueOnce({ saved: ["mine"] });
    await syncSaved();
    expect(ask).toHaveBeenLastCalledWith({ action: "accountSaved", add: ["mine"], remove: [] });
    expect(readWishlist()).toEqual(["mine"]);
    forgetSaved();
    expect(readWishlist()).toEqual([]);
    expect(agreed()).toBeNull();
  });

  it("leaves a guest's own hearts alone on signing out", () => {
    writeWishlist(["a"]);
    forgetSaved();
    expect(readWishlist()).toEqual(["a"]);
  });
});
