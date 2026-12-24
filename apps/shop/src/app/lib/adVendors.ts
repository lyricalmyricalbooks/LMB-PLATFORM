// Each ad company's own loader and event names (lib/adPixels.ts decides when any of this may run). Names and fields were
// checked against the companies' guides on 24 December 2026:
//   Meta       developers.facebook.com/docs/meta-pixel/reference
//   Pinterest  help.pinterest.com/en/business/article/add-event-codes
//   TikTok     ads.tiktok.com/help/article/standard-events-parameters ("Purchase" replaced "CompletePayment")
//   Google     support.google.com/google-ads/answer/7305793 (item ids match the Merchant Center file)
//   Microsoft  help.ads.microsoft.com › Example custom events for e-commerce customers
//   Snapchat   PAGE_VIEW, VIEW_CONTENT, ADD_CART, START_CHECKOUT, PURCHASE
//   Reddit     PageVisit, ViewContent, AddToCart, Purchase (it has no "checkout started")
// Where a company can look for emails or phone numbers on the page by itself, that is switched off.
import { afterPageLoad } from "./afterPageLoad";
import { cleanLocation } from "./ga4";
import { AD_COMPANIES, type AdCompany, type AdEvent, type AdIds, type AdStep } from "./adPixels";

const win = () => window as any;
type Company = { load: (id: string) => void; page: () => void; step: (step: AdStep, e: AdEvent) => void; consent?: (yes: boolean) => void };

function addScript(src: string, onload?: () => void) {
  afterPageLoad(() => {
    const s = document.createElement("script");
    s.async = true;
    s.src = src;
    if (onload) s.onload = onload;
    document.head.appendChild(s);
  });
}

/** The small stand-in every company ships: calls wait in a list until its own script arrives and takes over. */
function queueFunction(list: string, handler: string) {
  const f: any = (...args: unknown[]) => { if (f[handler]) f[handler](...args); else f[list].push(args); };
  f[list] = [];
  return f;
}

const idsOf = (e: AdEvent) => e.items.map((i) => i.id);
const count = (e: AdEvent) => e.items.reduce((n, i) => n + i.quantity, 0);
const money = (e: AdEvent) => ({ value: e.value, currency: e.currency });
/** A product page shows every edition, so Meta and TikTok are told the whole product; a bag holds one edition. */
const wholeProduct = (step: AdStep, e: AdEvent) => step === "view" && !!e.items[0]?.groupId;

const meta: Company = {
  load(id) {
    const w = win();
    if (!w.fbq) {
      const f = queueFunction("queue", "callMethod");
      f.push = f; f.loaded = true; f.version = "2.0";
      w.fbq = f; w._fbq = w._fbq || f;
      addScript("https://connect.facebook.net/en_US/fbevents.js");
    }
    w.fbq("consent", "grant");
    w.fbq("set", "autoConfig", false, id); // no reading of buttons and forms by itself
    w.fbq("init", id);
  },
  page: () => win().fbq("track", "PageView"),
  step(step, e) {
    const name = { view: "ViewContent", add: "AddToCart", checkout: "InitiateCheckout", purchase: "Purchase" }[step];
    const whole = wholeProduct(step, e);
    const data = { ...money(e), content_type: whole ? "product_group" : "product", content_ids: whole ? [e.items[0].groupId] : idsOf(e), ...(whole ? {} : { contents: e.items.map((i) => ({ id: i.id, quantity: i.quantity })) }) };
    if (e.orderId) win().fbq("track", name, data, { eventID: e.orderId });
    else win().fbq("track", name, data);
  },
  consent: (yes) => win().fbq("consent", yes ? "grant" : "revoke"),
};

const pinterest: Company = {
  load(id) {
    const w = win();
    if (!w.pintrk) {
      const p: any = (...args: unknown[]) => { p.queue.push(args); };
      p.queue = []; p.version = "3.0";
      w.pintrk = p;
      addScript("https://s.pinimg.com/ct/core.js");
    }
    w.pintrk("load", id);
  },
  page: () => win().pintrk("page"),
  step(step, e) {
    const name = { view: "pagevisit", add: "addtocart", checkout: "initiatecheckout", purchase: "checkout" }[step];
    win().pintrk("track", name, {
      ...money(e), order_quantity: count(e), line_items: e.items.map((i) => ({ product_id: i.id, product_price: i.price, product_quantity: i.quantity })),
      ...(e.orderId ? { order_id: e.orderId, event_id: e.orderId } : {}),
    });
  },
};

const TIKTOK_METHODS = ["page", "track", "identify", "instances", "debug", "on", "off", "once", "ready", "alias", "group", "enableCookie", "disableCookie", "holdConsent", "revokeConsent", "grantConsent"];
const tiktok: Company = {
  load(id) {
    const w = win();
    w.TiktokAnalyticsObject = "ttq";
    const ttq: any = (w.ttq = w.ttq || []);
    if (!ttq.methods) {
      ttq.methods = TIKTOK_METHODS;
      ttq.setAndDefer = (t: any, e: string) => { t[e] = (...args: unknown[]) => { t.push([e, ...args]); }; };
      for (const m of TIKTOK_METHODS) ttq.setAndDefer(ttq, m);
      ttq.instance = (t: string) => { const e = ttq._i[t] || []; for (const m of TIKTOK_METHODS) ttq.setAndDefer(e, m); return e; };
      ttq.load = (e: string, n?: unknown) => {
        const r = "https://analytics.tiktok.com/i18n/pixel/events.js";
        ttq._i = ttq._i || {}; ttq._i[e] = []; ttq._i[e]._u = r;
        ttq._t = ttq._t || {}; ttq._t[e] = +new Date();
        ttq._o = ttq._o || {}; ttq._o[e] = n || {};
        addScript(`${r}?sdkid=${encodeURIComponent(e)}&lib=ttq`);
      };
    }
    ttq.load(id);
  },
  page: () => win().ttq.page(),
  step(step, e) {
    const name = { view: "ViewContent", add: "AddToCart", checkout: "InitiateCheckout", purchase: "Purchase" }[step];
    const whole = wholeProduct(step, e);
    const content_type = whole ? "product_group" : "product";
    const data = { ...money(e), content_type, contents: e.items.map((i) => ({ content_id: whole ? i.groupId : i.id, content_type, quantity: i.quantity, price: i.price })) };
    if (e.orderId) win().ttq.track(name, data, { event_id: e.orderId });
    else win().ttq.track(name, data);
  },
  consent: (yes) => (yes ? win().ttq.grantConsent() : win().ttq.revokeConsent()),
};

let adsTag = "", saleLabel = "";
/** Google's own list may be shared with Google Analytics (lib/ga4.ts), so every call names the ads tag. */
const gtag = (...args: unknown[]) => win().gtag(...args);
const googleConsent = (yes: boolean) => {
  const say = yes ? "granted" : "denied";
  gtag("consent", "update", { ad_storage: say, ad_user_data: say, ad_personalization: say });
};
const googlePage = () => ({ send_to: adsTag, page_location: cleanLocation(window.location.href) });
const google: Company = {
  load(id) {
    const w = win();
    adsTag = id.split("/")[0];
    saleLabel = id.includes("/") ? id : "";
    w.dataLayer = w.dataLayer || [];
    if (!w.gtag) {
      w.gtag = function gtagQueue() { w.dataLayer.push(arguments); };
      gtag("js", new Date());
    }
    googleConsent(true);
    gtag("config", adsTag, { send_page_view: false, page_location: cleanLocation(window.location.href) });
    addScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(adsTag)}`);
  },
  page: () => gtag("event", "page_view", googlePage()),
  step(step, e) {
    const name = { view: "view_item", add: "add_to_cart", checkout: "begin_checkout", purchase: "purchase" }[step];
    const sale = e.orderId ? { transaction_id: e.orderId } : {};
    gtag("event", name, { ...googlePage(), ...money(e), ...sale, items: e.items.map((i) => ({ id: i.id, price: i.price, quantity: i.quantity, google_business_vertical: "retail" })) });
    if (step === "purchase" && saleLabel) gtag("event", "conversion", { ...googlePage(), send_to: saleLabel, ...money(e), ...sale });
  },
  consent: googleConsent,
};

const snapchat: Company = {
  load(id) {
    const w = win();
    if (!w.snaptr) {
      w.snaptr = queueFunction("queue", "handleRequest");
      addScript("https://sc-static.net/scevent.min.js");
    }
    w.snaptr("init", id);
  },
  page: () => win().snaptr("track", "PAGE_VIEW"),
  step(step, e) {
    const name = { view: "VIEW_CONTENT", add: "ADD_CART", checkout: "START_CHECKOUT", purchase: "PURCHASE" }[step];
    win().snaptr("track", name, { price: e.value, currency: e.currency, item_ids: idsOf(e), number_items: count(e), ...(e.orderId ? { transaction_id: e.orderId, client_dedup_id: e.orderId } : {}) });
  },
};

const reddit: Company = {
  load(id) {
    const w = win();
    if (!w.rdt) {
      w.rdt = queueFunction("callQueue", "sendEvent");
      addScript("https://www.redditstatic.com/ads/pixel.js");
    }
    w.rdt("init", id, { aam: { email: false, phone_number: false } });
  },
  page: () => win().rdt("track", "PageVisit"),
  step(step, e) {
    if (step === "checkout") return;
    const name = { view: "ViewContent", add: "AddToCart", purchase: "Purchase" }[step];
    win().rdt("track", name, { ...money(e), itemCount: count(e), products: e.items.map((i) => ({ id: i.id, quantity: i.quantity, itemPrice: i.price })), ...(e.orderId ? { transactionId: e.orderId, conversionId: e.orderId } : {}) });
  },
  consent: (yes) => win().rdt(yes ? "enableFirstPartyCookies" : "disableFirstPartyCookies"),
};

let firstPageCounted = false;
const microsoft: Company = {
  load(id) {
    const w = win();
    w.uetq = w.uetq || [];
    w.uetq.push("consent", "default", { ad_storage: "granted" });
    addScript("https://bat.bing.com/bat.js", () => {
      if (typeof w.UET !== "function") return;
      // Its own watching of page changes stays off: it would report the account and order pages too.
      const waiting = w.uetq;
      w.uetq = new w.UET({ ti: id, enableAutoSpaTracking: false, q: waiting });
      w.uetq.push("pageLoad");
    });
  },
  page() {
    // Its own "pageLoad" above already counts the first page.
    if (firstPageCounted) win().uetq.push("event", "page_view", { page_path: window.location.pathname, page_title: document.title });
    firstPageCounted = true;
  },
  step(step, e) {
    const about = { ecomm_prodid: idsOf(e) };
    if (step === "view") { win().uetq.push("event", "", { ...about, ecomm_pagetype: "product" }); return; }
    const name = { add: "add_to_cart", checkout: "begin_checkout", purchase: "purchase" }[step];
    win().uetq.push("event", name, {
      ...about, ecomm_pagetype: step === "purchase" ? "purchase" : "cart", ecomm_totalvalue: e.value, revenue_value: e.value, currency: e.currency,
      items: e.items.map((i) => ({ id: i.id, quantity: i.quantity, price: i.price })), ...(e.orderId ? { transaction_id: e.orderId } : {}),
    });
  },
  consent: (yes) => win().uetq.push("consent", "update", { ad_storage: yes ? "granted" : "denied" }),
};

const COMPANIES: Record<AdCompany, Company> = { meta, pinterest, tiktok, google, snapchat, reddit, microsoft };
const started = new Set<AdCompany>();

/** One company's trouble never stops the others, or the shop. */
function each(run: (company: Company) => void) {
  for (const c of started) { try { run(COMPANIES[c]); } catch { /* that company misses this one */ } }
}

/** Starts every company with a code that hasn't started yet. */
export function startAds(ids: AdIds) {
  for (const c of AD_COMPANIES) {
    if (!ids[c] || started.has(c)) continue;
    try { COMPANIES[c].load(ids[c]); started.add(c); } catch { /* left off */ }
  }
}
export const sendPage = () => each((c) => c.page());
export const sendStep = (step: AdStep, e: AdEvent) => each((c) => c.step(step, e));
/** The shopper changed their mind: the companies that can be told are told. */
export const sendConsent = (yes: boolean) => each((c) => c.consent?.(yes));

/** Test hook. */
export function __resetAdVendorsForTests() { started.clear(); firstPageCounted = false; adsTag = ""; saleLabel = ""; }
