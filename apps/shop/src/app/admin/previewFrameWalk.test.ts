// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import {
  applyPreviewFrameStyle,
  cleanPreviewPath,
  formatPreviewAddress,
  keepWalkInFrame,
  type PreviewWalkState,
} from "./previewFrameWalk";

function makeFakeWin(initial = "https://shop.example/?preview=true") {
  const url = new URL(initial);
  const calls: string[] = [];
  const pushed = vi.fn();
  const scrolled = vi.fn();
  const events: string[] = [];
  const win: any = {
    location: {
      get href() { return url.href; },
      get origin() { return url.origin; },
      get pathname() { return url.pathname; },
      get search() { return url.search; },
      get hash() { return url.hash; },
    },
    history: {
      pushState: pushed,
      replaceState: (_d: any, _t: string, next?: string | URL | null) => {
        if (next != null) {
          const u = new URL(String(next), url.href);
          url.pathname = u.pathname;
          url.search = u.search;
          url.hash = u.hash;
          calls.push(String(next));
        }
      },
    },
    document,
    scrollTo: scrolled,
    dispatchEvent: (e: Event) => { events.push(e.type); return true; },
  };
  return { win, calls, pushed, scrolled, events };
}

describe("previewFrameWalk", () => {
  it("cleans preview query param, strips baseUrl, and preserves other params and hashes", () => {
    expect(cleanPreviewPath("/?preview=true")).toBe("/");
    expect(cleanPreviewPath("/collections/all?q=jam&preview=true#top")).toBe("/collections/all?q=jam#top");
    expect(cleanPreviewPath("/myshop/books/mug?preview=true", undefined, "/myshop/")).toBe("/books/mug");
    expect(cleanPreviewPath("/myshop?preview=true", undefined, "/myshop")).toBe("/");
    expect(cleanPreviewPath("/books/a", "?preview=true&sort=new")).toBe("/books/a?sort=new");
  });

  it("formats addresses cleanly without trailing slashes or protocols", () => {
    expect(formatPreviewAddress("https://lmb-test-goods.web.app/", "/")).toBe("lmb-test-goods.web.app");
    expect(formatPreviewAddress("lmb-test-goods.web.app", "/candles")).toBe("lmb-test-goods.web.app/candles");
    expect(formatPreviewAddress("http://shop.example", "books/oak")).toBe("shop.example/books/oak");
  });

  it("keeps walks in replaceState, tracks Back / Start page trail, and stays idempotent", () => {
    const states: PreviewWalkState[] = [];
    const { win, calls, pushed, scrolled, events } = makeFakeWin();
    const h1 = keepWalkInFrame(win, { startPath: "/", onNavigate: (s) => states.push(s) })!;
    const h2 = keepWalkInFrame(win, { onNavigate: (s) => states.push(s) })!;
    expect(h1).toBe(h2);

    win.history.pushState({}, "", "/collections/all?q=jam");
    win.history.pushState({}, "", "/books/mug#top");
    expect(pushed).not.toHaveBeenCalled();
    expect(calls).toEqual(["/collections/all?q=jam&preview=true", "/books/mug?preview=true#top"]);
    expect(states.at(-1)).toEqual({ path: "/books/mug#top", canBack: true, atStart: false });

    h1.goBack();
    expect(states.at(-1)).toEqual({ path: "/collections/all?q=jam", canBack: true, atStart: false });
    expect(events).toContain("popstate");
    expect(scrolled).toHaveBeenCalledWith(0, 0);

    h1.goHome();
    expect(states.at(-1)).toEqual({ path: "/", canBack: false, atStart: true });
    expect(calls.at(-1)).toBe("/?preview=true");

    h1.navigate("/book");
    expect(states.at(-1)).toEqual({ path: "/book", canBack: false, atStart: true });
    expect(calls.at(-1)).toBe("/book?preview=true");

    h1.destroy();
  });

  it("intercepts external links, blocks /admin, and normalizes _top/_parent targets", () => {
    const { win } = makeFakeWin();
    const openSpy = vi.spyOn(window, "open").mockImplementation(() => null);
    const handle = keepWalkInFrame(win, { startPath: "/" })!;

    const ext = document.createElement("a");
    ext.href = "https://other.example/hi";
    document.body.append(ext);
    const extEv = new MouseEvent("click", { bubbles: true, cancelable: true });
    ext.dispatchEvent(extEv);
    expect(extEv.defaultPrevented).toBe(true);
    expect(openSpy).toHaveBeenCalledWith("https://other.example/hi", "_blank", "noopener,noreferrer");

    const admin = document.createElement("a");
    admin.setAttribute("href", "/admin/orders");
    document.body.append(admin);
    const adminEv = new MouseEvent("click", { bubbles: true, cancelable: true });
    admin.dispatchEvent(adminEv);
    expect(adminEv.defaultPrevented).toBe(true);

    const topLink = document.createElement("a");
    topLink.setAttribute("href", "/about");
    topLink.setAttribute("target", "_top");
    document.body.append(topLink);
    topLink.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    expect(topLink.getAttribute("target")).toBe("_self");

    ext.remove();
    admin.remove();
    topLink.remove();
    handle.destroy();
    openSpy.mockRestore();
  });

  it("applies thin scrollbars, clears scrollbarWidth none, caps tall desktop heroes, and never hides overflow", () => {
    document.documentElement.style.scrollbarWidth = "none";
    applyPreviewFrameStyle(window, { desktop: true, virtualHeight: 1400, containScroll: true });
    const css = document.getElementById("preview-frame-polish")!.textContent!;
    expect(document.documentElement.style.scrollbarWidth).toBe("");
    expect(css).toContain("scrollbar-width:thin");
    expect(css).toContain("overscroll-behavior-y:contain");
    expect(css).toContain(".fm-po{min-height:min(680px,100vh)!important}");
    expect(css).not.toContain("overflow:hidden");

    applyPreviewFrameStyle(window, { desktop: false, virtualHeight: 800, containScroll: false });
    const updated = document.getElementById("preview-frame-polish")!.textContent!;
    expect(updated).toContain("overscroll-behavior-y:auto");
    expect(updated).not.toContain(".fm-po");
    document.getElementById("preview-frame-polish")?.remove();
  });
});
