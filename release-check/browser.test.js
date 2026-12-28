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
  const went = [];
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
        async goto(url) { went.push([size, url, seedCount]); hash = url.split("#")[1] || "overview"; },
        async route() {},
        async unroute() {},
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
          if (src.includes("document.title")) return true;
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
  assert.deepEqual(went, [
    ["laptop", "https://shop.example/__release-check", 0],
    ["laptop", "https://shop.example/admin#overview", 1],
    ["phone", "https://shop.example/admin#overview", 1],
  ], "the app is opened only once the sign-in is written, in every tab");
  assert.equal(maxActive, 2);
  assert.deepEqual(result.problems, [
    "#sales on a laptop: stays empty",
    "#orders on a phone: scrolls sideways",
    "#orders on a phone: threw: https://shop.example/admin#orders: phone boom",
  ]);
  await browser.close();
});

test("the sign-in is written from an empty page of the shop's own origin; a tab opened meanwhile waits, and a failed one is tried again", async () => {
  const log = [];
  let empty = true;
  let fail = true;
  const { chromium } = fakeChromium({
    onPage: (idx) => {
      let answer = null;
      return {
        on() {},
        url: () => "",
        async close() {},
        async route(url, handler) { await handler({ fulfill: async (given) => { answer = given; } }); log.push([idx, "route", url]); },
        async unroute(url) { log.push([idx, "unroute", url]); },
        async goto(url) { log.push([idx, "goto", url]); },
        async evaluate(fn) {
          if (String(fn).includes("document.title")) { log.push([idx, "looked"]); return empty; }
          if (!String(fn).includes("indexedDB.open")) return "";
          assert.equal(answer.status, 200);
          assert.doesNotMatch(answer.body, /<script/, "no app is running to take the sign-in away again");
          await new Promise((r) => setTimeout(r, 10));
          if (fail) { fail = false; throw new Error("no store"); }
          log.push([idx, "signed in"]);
        },
        async waitForFunction() { return true; },
        async waitForLoadState() { log.push([idx, "settled"]); },
      };
    },
  });
  const browser = await playwrightBrowser({ chromium });
  const open = () => browser.openStockroom({ url: "https://shop.example/stockroom/app", session: { apiKey: "k1", user: { uid: "u1" } } });
  await assert.rejects(open(), /no store/);
  log.length = 0;
  await Promise.all([open(), open()]);
  assert.equal(log.filter(([, what]) => what === "signed in").length, 1);
  const at = log.findIndex(([, what]) => what === "signed in");
  const opened = log.map(([, what, url], i) => (what === "goto" && url.endsWith("/stockroom/app") ? i : -1)).filter((i) => i >= 0);
  assert.equal(opened.length, 2);
  assert.ok(opened.every((i) => i > at));
  assert.ok(!log.some(([, what]) => what === "settled"));
  // The shop's own worker answered with the app: it settles before the sign-in is written.
  empty = false;
  log.length = 0;
  await browser.openStockroom({ url: "https://other.example/stockroom/app", session: { apiKey: "k1", user: { uid: "u1" } } });
  assert.ok(log.findIndex(([, what]) => what === "settled") < log.findIndex(([, what]) => what === "signed in") && log.some(([, what]) => what === "settled"));
  await browser.close();
});
