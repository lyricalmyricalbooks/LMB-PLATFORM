import { test } from "node:test";
import assert from "node:assert/strict";
import { TIME_LABEL, playwrightBrowser } from "./browser.js";

test("the booking check finds a time button in every English clock, Canadian a.m./p.m. included", () => {
  for (const label of ["10:00 AM", "2:30 pm", "14:30", " 9:15 ", "10:00 a.m.", "5:30 p.m.", "5:30 p.m"]) assert.match(label, TIME_LABEL, label);
  for (const label of ["Continue", "15 min", "10:00 AM – 11:00 AM", "Morning", "Dec 10"]) assert.doesNotMatch(label, TIME_LABEL, label);
});

function fakeChromium({ onPage }) {
  const pages = [];
  return {
    pages,
    chromium: {
      async launch() {
        return {
          async close() {},
          async newContext() {
            return {
              setDefaultTimeout() {},
              async newPage() {
                const page = onPage(pages.length);
                pages.push(page);
                return page;
              },
            };
          },
        };
      },
    },
  };
}

test("pagesLoad skips phone rejectCookies and clicks reject with force and short timeout", async () => {
  const calls = [];
  let consentSet = false;
  const { chromium } = fakeChromium({
    onPage: () => ({
      on() {},
      async close() {},
      async setViewportSize() {},
      async goto(url) { calls.push(["goto", url]); },
      async waitForSelector() {},
      async waitForFunction() { return true; },
      async evaluate(fn) {
        if (String(fn).includes("lm:cookie-consent")) return consentSet;
        if (String(fn).includes("scrollWidth")) return false;
        return 0;
      },
      locator(sel) {
        if (sel.includes("errorPanel")) return { async count() { return 0; } };
        return {
          async waitFor(opts) { calls.push(["dialog.waitFor", opts]); },
          locator() {
            return {
              filter() {
                return {
                  first() {
                    return {
                      async click(opts) {
                        calls.push(["reject.click", opts]);
                        consentSet = true;
                      },
                    };
                  },
                };
              },
            };
          },
        };
      },
    }),
  });
  const browser = await playwrightBrowser({ chromium });
  const result = await browser.pagesLoad({ siteUrl: "https://shop.example", bookSlug: "book-1", collection: "all" });
  assert.deepEqual(result.problems, []);
  assert.deepEqual(calls.filter(([k]) => k === "dialog.waitFor"), [["dialog.waitFor", { timeout: 2000 }]]);
  assert.deepEqual(calls.filter(([k]) => k === "reject.click"), [["reject.click", { force: true, timeout: 2000 }]]);
  await browser.close();
});

test("walkAdmin seeds auth once, walks viewports concurrently, isolates crashes per tab, and preserves laptop-first order", async () => {
  let seedCount = 0;
  let reloadCount = 0;
  let active = 0;
  let maxActive = 0;
  const { chromium } = fakeChromium({
    onPage: (idx) => {
      const listeners = [];
      let hash = "overview";
      const size = idx === 0 ? "laptop" : "phone";
      return {
        listeners,
        url() { return `https://shop.example/admin#${hash}`; },
        on(event, fn) { if (event === "pageerror") listeners.push(fn); },
        async close() {},
        async setViewportSize() {},
        async goto(url) { hash = url.split("#")[1] || "overview"; },
        async reload() { reloadCount += 1; },
        async waitForSelector() {},
        async waitForLoadState() {},
        async waitForTimeout() {},
        async waitForFunction(fn) {
          if (String(fn).includes("innerText.slice(0, 200)")) return true;
          active += 1;
          maxActive = Math.max(maxActive, active);
          await new Promise((r) => setTimeout(r, 15));
          if (size === "phone" && hash === "orders") {
            for (const listener of listeners) listener(new Error("phone boom"));
          }
          active -= 1;
          return true;
        },
        async evaluate(fn, arg) {
          const src = String(fn);
          if (src.includes("indexedDB.open")) { seedCount += 1; return true; }
          if (src.includes("window.location.hash = h")) { hash = arg; return; }
          if (src.includes("replace(/^#/")) return hash;
          if (src.includes("innerText.slice(0, 200)")) return `text-${hash}`;
          return {
            text: size === "laptop" && hash === "sales" ? 10 : 200,
            sideways: size === "phone" && hash === "orders",
            errors: [],
            loading: false,
          };
        },
      };
    },
  });
  const browser = await playwrightBrowser({ chromium });
  const result = await browser.walkAdmin({
    siteUrl: "https://shop.example",
    session: { apiKey: "k1", user: { uid: "u1" } },
    pages: ["overview", "orders", "sales"],
  });
  assert.equal(seedCount, 1);
  assert.equal(reloadCount, 1);
  assert.equal(maxActive, 2);
  assert.deepEqual(result.problems, [
    "#sales on a laptop: stays empty",
    "#orders on a phone: scrolls sideways",
    "#orders on a phone: threw: https://shop.example/admin#orders: phone boom",
  ]);
  await browser.close();
});
