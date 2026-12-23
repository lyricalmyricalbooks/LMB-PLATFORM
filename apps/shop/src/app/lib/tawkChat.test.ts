// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("./ownerDevice", () => ({ looksAutomated: () => false, isOwnerDevice: () => true, isShopOwner: () => true }));
vi.mock("./afterPageLoad", () => ({ afterPageLoad: (fn: () => void) => fn() }));
import { CONSENT_EVENT, CONSENT_KEY, noteCookieBanner } from "./consent";
import { __resetTawkForTests, cleanTawkChat, configureTawk, tawkRoute } from "./tawkChat";

const ID = "5f1a2b3c4d5e6f7a8b9c0d1e/1hq2abcde";
const scripts = () => [...document.querySelectorAll("script")].map((s) => s.src);
const answer = (analytics: boolean) => { localStorage.setItem(CONSENT_KEY, JSON.stringify({ analytics, marketing: false })); window.dispatchEvent(new CustomEvent(CONSENT_EVENT)); };
const go = (path: string) => { history.pushState(null, "", path); tawkRoute(); };

beforeEach(() => {
  __resetTawkForTests();
  localStorage.clear();
  document.head.innerHTML = "";
  delete (window as any).Tawk_API;
  history.pushState(null, "", "/");
  noteCookieBanner({ showCookieBanner: true });
});

describe("tawk.to chat", () => {
  it("reads the direct chat link, the widget's code and what was saved; nothing else", () => {
    for (const v of [`https://tawk.to/chat/${ID}`, ` https://tawk.to/chat/${ID}/ `, `s1.src='https://embed.tawk.to/${ID}';`, ID]) expect(cleanTawkChat(v), v).toBe(ID);
    expect(cleanTawkChat("https://tawk.to/chat/5f1a2b3c4d5e6f7a8b9c0d1e/default")).toBe("5f1a2b3c4d5e6f7a8b9c0d1e/default");
    for (const v of ["", undefined, "https://dashboard.tawk.to/", "https://evil.example/5f1a2b3c4d5e6f7a8b9c0d1e/x", "<script>"]) expect(cleanTawkChat(v)).toBe("");
  });

  it("waits for a clear yes to cookies, even in a shop with no cookie banner", () => {
    configureTawk(ID);
    expect(scripts()).toEqual([]);
    noteCookieBanner({ showCookieBanner: false });
    expect(scripts()).toEqual([]);
    answer(false);
    expect(scripts()).toEqual([]);
    answer(true);
    expect(scripts()).toEqual([`https://embed.tawk.to/${ID}`]);
  });

  it("never loads at checkout, and goes away when a shopper gets there or changes their mind", () => {
    history.pushState(null, "", "/checkout");
    answer(true);
    configureTawk(ID);
    expect(scripts()).toEqual([]);
    go("/books/salt");
    expect(scripts()).toHaveLength(1);
    const api = Object.assign((window as any).Tawk_API, { hideWidget: vi.fn(), showWidget: vi.fn(), shutdown: vi.fn(), start: vi.fn() });
    go("/checkout");
    api.onLoad(); // it finished loading after they reached checkout
    expect(api.shutdown).toHaveBeenCalledTimes(1);
    go("/");
    expect(api.start).toHaveBeenCalledWith({ showWidget: true });
    answer(false);
    expect(api.hideWidget).toHaveBeenCalledTimes(2);
    expect(scripts()).toHaveLength(1);
  });
});
