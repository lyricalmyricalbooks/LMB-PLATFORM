// The release check's browser: Playwright driving the test shop's real pages, as a shopper and as the test owner. The
// checks (checks.js) only call the four methods below, so tests give them a pretend browser instead.
//
// Pass Playwright's `chromium` (the caller loads Playwright; the platform's own tests never need it):
//
//   const { chromium } = createRequire(import.meta.url)("playwright");
//   const browser = await playwrightBrowser({ chromium });
//
// Selectors follow the shop's own click-through check (apps/shop/scripts/storefront-smoke.mjs): field ids from
// checkoutDetails.ts and class names, never words, since every word on the shop is editable in Studio.

export const TEST_CARD = Object.freeze({ number: "4242424242424242", expiry: "12 / 34", cvc: "123", postalCode: "M5H 2N2" });

/** Where Firebase's web SDK keeps a signed-in user (browserLocalPersistence, the default for getAuth). */
export const AUTH_DB = Object.freeze({ name: "firebaseLocalStorageDb", store: "firebaseLocalStorage", keyPath: "fbase_key" });
export const authKey = (apiKey) => `firebase:authUser:${apiKey}:[DEFAULT]`;
// A time button on the Book a time page, in any English clock the browser picks: "2:30 PM", "14:30", or Canadian
// "2:30 p.m." (the check's browser is en-CA, and newer Chromium writes a.m./p.m. there; 4 December 2026 every update
// failed because only "AM/PM" matched).
export const TIME_LABEL = /^\s*\d{1,2}:\d{2}\s*([ap]\.?\s?m\.?)?\s*$/i;

/** Runs in the page: stores `value` under `key` in Firebase's sign-in store, making the store when it isn't there. */
export function seedAuthInPage({ db, key, value }) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(db.name, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(db.store, { keyPath: db.keyPath });
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const handle = open.result;
      const tx = handle.transaction(db.store, "readwrite");
      tx.objectStore(db.store).put({ [db.keyPath]: key, value });
      tx.oncomplete = () => { handle.close(); resolve(true); };
      tx.onerror = () => reject(tx.error);
    };
  });
}

/** Every admin page, as the address after # (riso/nav.ts, combined.ts). */
export const ADMIN_PAGES = Object.freeze([
  "overview", "orders", "sales", "customers", "messages", "catalog", "reviews", "ads", "channels", "discounts", "giftCards", "socialPosts",
  "inventory", "settings/general", "settings/shipping", "settings/payments", "settings/taxes", "settings/notifications",
  "settings/google", "settings/apps", "settings/team", "settings/security", "settings/plan", "settings/billing",
  "stockroom/todo", "stockroom/dashboard", "stockroom/history", "stockroom/pos", "stockroom/taxcenter", "stockroom/sheets",
]);

/**
 * Runs in the stockroom page when it hasn't accepted the test owner: what it shows and what its sign-in carries, in
 * one line, so a failed release check says why. Reads the pass's claims (never prints the pass) and asks the rules
 * the stockroom itself asks (apps/stockroom/src/firebase.js _fbAskRulesIfPublisher).
 */
export async function stockroomDiagnosis() {
  const parts = [`at ${location.pathname}`];
  const gate = document.getElementById("pw-gate");
  const gateShown = !!gate && getComputedStyle(gate).display !== "none" && !gate.hidden;
  parts.push(gateShown ? "the sign-in screen is showing" : "the sign-in screen is gone");
  const message = document.getElementById("pw-err")?.textContent?.trim();
  if (message) parts.push(`it says "${message.slice(0, 160)}"`);
  parts.push(`IS_PUBLISHER is ${String(window.IS_PUBLISHER)}`);
  let token = "";
  try { token = (await window._fbGetIdToken?.()) || ""; } catch (e) { parts.push(`the sign-in pass couldn't be read (${e?.code || e?.message})`); }
  if (!token) parts.push("nobody is signed in");
  else {
    try {
      const claims = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
      const tenant = claims.firebase?.tenant;
      const wanted = window.__SHOP_PROFILE__?.tenant ?? null;
      parts.push(`signed in on list ${tenant ?? "(the project's own)"}${tenant === wanted ? "" : `, but the shop's list is ${wanted ?? "(the project's own)"}`}`);
      parts.push(`address verified: ${claims.email_verified === true}`, `role: ${claims.role ?? "none"}`);
    } catch { parts.push("the sign-in pass couldn't be read"); }
    try {
      const answer = await window._fbAskRulesIfPublisher?.();
      parts.push(answer === true ? "the rules say owner" : answer === false ? "the rules refuse the owner (check the shop's record in the stockroom database: tenant and owner address)" : "the rules didn't answer");
    } catch { parts.push("the rules couldn't be asked"); }
  }
  return parts.join(", ");
}

// A home page is there once it shows a product card or a way into the shop: a shop with no products
// yet, or a page built from words and links, has no product cards and is healthy all the same (24 December 2026).
const HOME_READY = [".fm-card-title", ...["/books/", "/products/", "/collections/", "/book"].map((to) => `main a[href^="${to}"]`)].map((s) => `${s}:visible`).join(", ");

export async function playwrightBrowser({ chromium, launchOptions = {}, timeoutMs = 30_000 }) {
  const browser = await chromium.launch(launchOptions);
  // en-CA: checkout guesses Canada, which the test shop's one shipping zone covers.
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: "en-CA" });
  context.setDefaultTimeout(timeoutMs);
  const crashes = [];
  const newPage = async () => {
    const page = await context.newPage();
    page.on("pageerror", (error) => crashes.push(`${page.url()}: ${error.message}`));
    return page;
  };
  // A price is a digit next to a currency sign somewhere on the page. It gets a few seconds: on a cold load the products
  // are gone for a moment while the page's own parts arrive (24 December 2026, a healthy Test Studio failed on that).
  const showsPrice = (page) => page.waitForFunction(() => /[$€£]\s?\d|\d\s?[$€£]/.test((document.querySelector("main") || document.body).innerText), null, { timeout: Math.min(timeoutMs, 10_000) })
    .then(() => true, () => false);
  const errorPanel = async (page) => (await page.locator("[data-store-region='errorPanel']").count()) > 0;
  const rejectCookies = async (page) => {
    if (await page.evaluate(() => Boolean(localStorage.getItem("lm:cookie-consent"))).catch(() => false)) return;
    const dialog = page.locator("[role=dialog][aria-label='Cookie consent']");
    try {
      await dialog.waitFor({ timeout: 2000 });
      await dialog.locator("button").filter({ hasText: /reject/i }).first().click({ force: true, timeout: 2000 });
    } catch { /* no banner or covered by coming-soon wall */ }
  };
  // Each origin's sign-in, once per browser context: a tab opened meanwhile waits for it instead of starting signed out.
  const signingIn = new Map();
  /**
   * Signs an origin in as the test owner, then opens the page, so the app starts signed in. The sign-in is written from an
   * empty page of the same origin, answered here and never by the shop, because an app that is already starting settles
   * "nobody is signed in" a moment later and takes the freshly written sign-in away again (28 December 2026: Test Studio's
   * stockroom stayed on its sign-in screen in two updates of four, once four shops were checked side by side).
   */
  const signIn = async (page, url, session) => {
    const { origin } = new URL(url);
    const key = `${origin}|${session.apiKey}|${session.user?.uid ?? ""}`;
    if (!signingIn.has(key)) signingIn.set(key, writeSignIn(page, `${origin}/__release-check`, session));
    try { await signingIn.get(key); } catch (error) { signingIn.delete(key); throw error; }
    await page.goto(url);
  };
  const writeSignIn = async (page, empty, session) => {
    await page.route(empty, (route) => route.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><title>Release check</title>" }));
    await page.goto(empty);
    // A worker the shop installed can answer in place of the line above, with the app itself: then it is left to settle first.
    if (!(await page.evaluate(() => document.title === "Release check"))) await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
    await page.evaluate(seedAuthInPage, { db: AUTH_DB, key: authKey(session.apiKey), value: session.user });
    await page.unroute(empty);
  };
  const openPages = [];

  return {
    crashes,

    /**
     * Check 1: home, a book page and a collection page load with prices and no errors; then the home and book page
     * again at phone size (390 wide), where nothing may scroll sideways.
     */
    async pagesLoad({ siteUrl, bookSlug, collection }) {
      const page = await newPage();
      const problems = [];
      try {
        for (const [what, path, selector, phone] of [
          ["home page", "/", HOME_READY],
          ["book page", `/books/${bookSlug}`, ".fm-pdp-title"],
          ["collection page", `/collections/${collection}`, ".fm-card-title"],
          ["home page on a phone", "/", HOME_READY, true],
          ["book page on a phone", `/books/${bookSlug}`, ".fm-pdp-title", true],
        ]) {
          const before = crashes.length;
          try {
            if (phone) await page.setViewportSize({ width: 390, height: 844 });
            await page.goto(`${siteUrl}${path}`);
            await page.waitForSelector(selector);
            if (!phone && path === "/") await rejectCookies(page);
            if (!await showsPrice(page)) problems.push(`the ${what} shows no price`);
            if (await errorPanel(page)) problems.push(`the ${what} shows its error panel`);
            if (phone && await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) problems.push(`the ${what} scrolls sideways`);
          } catch (error) {
            problems.push(`the ${what} didn't load (${String(error.message).split("\n")[0]})`);
          }
          if (crashes.length > before) problems.push(`the ${what} threw: ${crashes.slice(before).join("; ")}`);
        }
      } finally {
        await page.close();
      }
      return { problems };
    },

    /** Check 2: one copy in the bag, checkout with Stripe's test card. Resolves to the order id once Stripe says paid. */
    async buy({ siteUrl, bookSlug, email, card = TEST_CARD }) {
      const page = await newPage();
      try {
        // Carrier quotes and the paid address finder cost money per call: the test shop uses its own rates.
        await page.route(/\/(getShippoRates|validateAddress)\b/, (route) => route.abort());
        await page.goto(`${siteUrl}/books/${bookSlug}`);
        await page.waitForSelector(".fm-pdp-title");
        await rejectCookies(page);
        // The button keeps a hover animation running, so Playwright never sees it "stable".
        await page.locator(".fm-pdp-card button").filter({ hasText: /add to bag/i }).first().click({ force: true });
        await page.waitForSelector(".fm-bag");
        await page.locator(".fm-bag button, .fm-bag a").filter({ hasText: /checkout/i, visible: true }).last().click({ force: true });
        await page.waitForURL(/\/checkout/);
        await page.fill("form input[type=email]", email);
        await page.fill("#co-field-name", "Release Check");
        if (await page.locator("#co-field-street").count()) {
          await page.fill("#co-field-street", "100 Queen St W");
          await page.fill("#co-field-city", "Toronto");
          await page.selectOption("#co-field-state", "ON");
          await page.fill("#co-field-zip", "M5H 2N2");
          await page.locator("#co-field-zip").blur();
          const choice = page.locator("input[name=fulfillment-option]").first();
          await choice.waitFor();
          await choice.check({ force: true });
        }
        // Stripe's card form lives in its own frames; the one with the card number is the one to fill.
        const frame = await stripeCardFrame(page, timeoutMs);
        await frame.locator("input[name=number]").fill(card.number);
        await frame.locator("input[name=expiry]").fill(card.expiry);
        await frame.locator("input[name=cvc]").fill(card.cvc);
        const postal = frame.locator("input[name=postalCode]");
        if (await postal.count()) await postal.fill(card.postalCode);
        await page.locator("button[type=submit].fm-co-paybtn-main").click({ force: true });
        // Checkout's own success address (Checkout.tsx successUrl): only reached after Stripe confirms the payment.
        await page.waitForURL(/[?&]success=true&order_id=/, { timeout: Math.max(timeoutMs, 90_000) });
        const orderId = new URL(page.url()).searchParams.get("order_id");
        if (!orderId) throw new Error("checkout finished without an order id");
        return { orderId };
      } finally {
        await page.close();
      }
    },

    /**
     * Check 9 (a services test shop): book the free service on the Book a time page as a client would, on the first
     * free time, and come back with the booking's id and its manage key (the page moves to /book?booking=<id>&key=<key>,
     * the same link the confirmation email carries).
     */
    async bookFree({ siteUrl, service, name = "Release Check", email }) {
      const page = await newPage();
      try {
        await page.goto(`${siteUrl}/book`);
        await rejectCookies(page);
        await page.locator(".fm-book-service, .fm-book-row").filter({ hasText: service }).first().click({ force: true });
        // The menu opens the service's own page first; the boxes layout goes straight to its times. A shop still on an
        // older release has the button under its old name.
        const choose = page.locator(".fm-svcp-book > .fm-track-btn, .fm-book-about-actions button").first();
        if (await choose.waitFor({ timeout: 3000 }).then(() => true, () => false)) await choose.click({ force: true });
        // The first day with times is picked for the client. A time that soon can't be cancelled by the client (the
        // shop's cancel notice, 24 hours on Test Studio), so pick the furthest day shown that has times, then its
        // earliest time.
        const time = page.locator("main button").filter({ hasText: TIME_LABEL }).first();
        await time.waitFor();
        const days = page.locator(".fm-book-day:not([data-empty])");
        if (await days.count() > 1) {
          await days.last().click({ force: true });
          await page.locator(".fm-book-day[aria-pressed=true]:not([data-empty])").last().waitFor();
          await time.waitFor();
        }
        await time.click({ force: true });
        await page.locator("main button").filter({ hasText: /continue/i }).first().click({ force: true });
        await page.fill("#bt-name", name);
        await page.fill("#bt-email", email);
        await page.locator("main button[type=submit]").first().click({ force: true });
        await page.waitForURL(/[?&]booking=[^&]+&key=/, { timeout: Math.max(timeoutMs, 60_000) });
        const url = new URL(page.url());
        const bookingId = url.searchParams.get("booking");
        const key = url.searchParams.get("key");
        if (!bookingId || !key) throw new Error("the Book a time page finished without a booking");
        if (await errorPanel(page)) throw new Error("the booking page shows its error panel after booking");
        return { bookingId, key };
      } finally {
        await page.close();
      }
    },

    /** Check 9: cancel that booking from its own page (the link in the client's email), as the client would. */
    async cancelBooking({ siteUrl, bookingId, key }) {
      const page = await newPage();
      try {
        await page.goto(`${siteUrl}/book?booking=${encodeURIComponent(bookingId)}&key=${encodeURIComponent(key)}`);
        await rejectCookies(page);
        await page.locator("[data-book-cancel]").first().click({ force: true });
        await page.locator("[data-book-cancel-yes]").first().click({ force: true });
        await page.locator("[data-book-cancelled]").first().waitFor({ timeout: Math.max(timeoutMs, 60_000) });
        return true;
      } finally {
        await page.close();
      }
    },

    /**
     * Check 4: the stockroom open and signed in as the test owner. It brings website orders in by itself only while
     * open (runWebsiteImport), so the page stays open until `close()`.
     */
    async openStockroom({ url, session }) {
      const page = await newPage();
      const before = crashes.length;
      await signIn(page, url, session);
      // Set once the stockroom has accepted the signed-in owner (apps/stockroom/src/main.js).
      try {
        await page.waitForFunction(() => window.IS_PUBLISHER === true, null, { timeout: Math.max(timeoutMs, 60_000) });
      } catch (error) {
        const why = await page.evaluate(stockroomDiagnosis).catch((e) => `couldn't look (${e.message})`);
        const errors = crashes.slice(before).slice(0, 3);
        await page.close().catch(() => {});
        throw new Error(`the stockroom didn't open as the test owner within a minute: ${why}${errors.length ? `; page errors: ${errors.join(" | ")}` : ""}`, { cause: error });
      }
      openPages.push(page);
      return { close: () => page.close() };
    },

    /** Check 6: the admin opens as the test owner and lists the order. */
    async adminShowsOrder({ siteUrl, session, orderId }) {
      const page = await newPage();
      try {
        await signIn(page, `${siteUrl}/admin#orders`, session);
        // Each order row's label names the order (OrdersDesk.tsx); words aren't matched.
        await page.locator(`[aria-label*="${orderId.replace(/["\\]/g, "")}"]`).first().waitFor({ timeout: Math.max(timeoutMs, 60_000) });
        return !(await errorPanel(page));
      } catch {
        return false;
      } finally {
        await page.close();
      }
    },

    /**
     * Opens every admin page as the test owner, on a laptop and on a phone, and lists what is wrong: a page crash,
     * the error panel, a page that stays empty or won't finish loading, a page that scrolls sideways on a phone.
     * Words are never matched (Studio edits them), only structure. Reads only; nothing is clicked or saved.
     */
    async walkAdmin({ siteUrl, session, pages = ADMIN_PAGES }) {
      const walkViewport = async (size, viewport, existingPage) => {
        const page = existingPage ?? await newPage();
        const tabCrashes = [];
        page.on("pageerror", (error) => tabCrashes.push(`${page.url()}: ${error.message}`));
        const found = [];
        try {
          if (!existingPage) {
            await page.setViewportSize(viewport);
            await signIn(page, `${siteUrl}/admin#overview`, session);
          }
          for (const hash of pages) {
            const before = tabCrashes.length;
            const failed = [];
            try {
              const prevHash = await page.evaluate(() => window.location.hash.replace(/^#/, ""));
              const prevText = await page.evaluate(() => (document.querySelector("main") || document.body).innerText.slice(0, 200));
              await page.evaluate((h) => { window.location.hash = h; }, hash);
              await page.waitForSelector("main, .admin-reso", { timeout: 20_000 });
              if (prevHash !== hash) {
                await page.waitForFunction(
                  (old) => (document.querySelector("main") || document.body).innerText.slice(0, 200) !== old,
                  prevText,
                  { timeout: 400 },
                ).catch(() => {});
              }
              const ready = await page.waitForFunction(() => {
                const main = document.querySelector("main") || document.body;
                const hasError = [...document.querySelectorAll("[data-store-region='errorPanel'], [role=alert]")]
                  .some((el) => el.offsetParent !== null && el.innerText.trim());
                return hasError || (document.body.innerText.length >= 80 && !/Loading|Reading your|Counting/i.test(main.innerText));
              }, null, { timeout: 2500 }).then(() => true, () => false);
              if (ready) {
                if (hash === "overview") await page.waitForLoadState("networkidle", { timeout: 1200 }).catch(() => {});
                else await page.waitForTimeout(250);
              }
              const state = await page.evaluate(() => ({
                text: document.body.innerText.length,
                sideways: document.documentElement.scrollWidth > window.innerWidth + 1,
                // Only an error someone can see: the admin keeps an empty, always-present region for problem messages
                // (role=alert), so a bare count named every page. The first one's words say what went wrong.
                errors: [...document.querySelectorAll("[data-store-region='errorPanel'], [role=alert]")]
                  .filter((el) => el.offsetParent !== null && el.innerText.trim())
                  .map((el) => el.innerText.trim().replace(/\s+/g, " ").slice(0, 120)),
                loading: /Loading|Reading your|Counting/i.test((document.querySelector("main") || document.body).innerText),
              }));
              if (state.text < 80) failed.push("stays empty");
              if (state.errors.length) failed.push(`shows an error ("${state.errors[0]}")`);
              if (state.loading) failed.push("is still loading after a few seconds");
              if (size === "phone" && state.sideways) failed.push("scrolls sideways");
            } catch (error) {
              failed.push(`didn't open (${String(error.message).split("\n")[0]})`);
            }
            if (tabCrashes.length > before) failed.push(`threw: ${tabCrashes.slice(before).join("; ")}`);
            for (const what of failed) found.push(`#${hash} on a ${size}: ${what}`);
          }
        } finally {
          await page.close();
        }
        return found;
      };
      // Seed auth on the laptop tab before opening phone so both tabs don't race IndexedDB creation.
      const laptopPage = await newPage();
      let seeded = false;
      try {
        await laptopPage.setViewportSize({ width: 1366, height: 860 });
        await signIn(laptopPage, `${siteUrl}/admin#overview`, session);
        seeded = true;
      } finally {
        if (!seeded) await laptopPage.close();
      }
      const [laptopProblems, phoneProblems] = await Promise.all([
        walkViewport("laptop", { width: 1366, height: 860 }, laptopPage),
        walkViewport("phone", { width: 390, height: 844 }),
      ]);
      return { problems: [...laptopProblems, ...phoneProblems] };
    },

    async close() {
      for (const page of openPages) await page.close().catch(() => {});
      await browser.close();
    },
  };
}

async function stripeCardFrame(page, timeoutMs) {
  const until = Date.now() + Math.max(timeoutMs, 30_000);
  while (Date.now() < until) {
    for (const frame of page.frames()) {
      if (!/js\.stripe\.com|stripe/.test(frame.url())) continue;
      if (await frame.locator("input[name=number]").count().catch(() => 0)) return frame;
    }
    await page.waitForTimeout(500);
  }
  throw new Error("Stripe's card form never appeared");
}
